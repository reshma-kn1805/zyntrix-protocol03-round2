import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import v1Raw from '../data/alerts-v1-nov2026.json';
import v2Raw from '../data/alerts-v2-dec2026.json';
import {
  AlertDataset,
  AppNotification,
  CabinetItem,
  CabinetTimelineEvent,
  DatasetHistoryEntry,
  MatchResult,
  ScanFields,
} from '../types';
import {
  deleteCabinetItem,
  getStorageWarning,
  loadCabinet,
  loadDatasetHistory,
  loadNotifications,
  loadStoredDataset,
  markAllNotificationsRead,
  saveCabinetItem,
  saveCabinetItemsBulk,
  saveDatasetHistory,
  saveNotification,
  saveStoredDataset,
} from '../lib/db';
import { matchBatchAgainstDataset } from '../lib/matchingEngine';
import { computeDatasetDiff } from '../lib/datasetLoader';
import { COPY } from '../config/copy';

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'alert';
  title: string;
  detail?: string;
}

export interface DatasetImportSummary {
  label: string;
  newAlertsCount: number;
  cabinetFlaggedCount: number;
  flaggedBatches: string[];
  importedAt: string;
}

interface AppContextValue {
  ready: boolean;
  dataset: AlertDataset;
  datasetHistory: DatasetHistoryEntry[];
  cabinet: CabinetItem[];
  notifications: AppNotification[];
  toasts: ToastMessage[];
  isOnline: boolean;
  storageWarning: string | null;
  lastImportSummary: DatasetImportSummary | null;
  chemistMode: boolean;
  setChemistMode: (val: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  addToCabinet: (params: {
    fields: ScanFields;
    matchResult: MatchResult;
    thumbnailDataUrl?: string;
    sourceMethod: CabinetItem['sourceMethod'];
  }) => Promise<CabinetItem>;
  removeFromCabinet: (id: string) => Promise<void>;
  recheckAllCabinet: (targetDataset?: AlertDataset) => Promise<{
    newlyFlagged: CabinetItem[];
    updatedItems: CabinetItem[];
  }>;
  applyNewDataset: (newDataset: AlertDataset) => Promise<DatasetImportSummary>;
  loadDec2026Update: () => Promise<DatasetImportSummary>;
  resetToNov2026Baseline: () => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  clearImportSummary: () => void;
  // Shared handoff for Result / Tour navigation
  pendingScanBatch: {
    fields: ScanFields;
    sourceMethod: CabinetItem['sourceMethod'];
    thumbnailDataUrl?: string;
    autoRunMatch?: boolean;
  } | null;
  setPendingScanBatch: (val: AppContextValue['pendingScanBatch']) => void;
}

const DEFAULT_DATASET = v1Raw as AlertDataset;
export const DEC_2026_DATASET = v2Raw as AlertDataset;
export const NOV_2026_DATASET = v1Raw as AlertDataset;

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [dataset, setDataset] = useState<AlertDataset>(DEFAULT_DATASET);
  const [datasetHistory, setDatasetHistory] = useState<DatasetHistoryEntry[]>([]);
  const [cabinet, setCabinet] = useState<CabinetItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [lastImportSummary, setLastImportSummary] = useState<DatasetImportSummary | null>(null);
  const [chemistMode, setChemistMode] = useState(false);
  const [pendingScanBatch, setPendingScanBatch] = useState<AppContextValue['pendingScanBatch']>(null);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      pushToast({ kind: 'info', title: 'Back online', detail: 'Cached assets remain ready for offline use.' });
    };
    const handleOffline = () => {
      setIsOnline(false);
      pushToast({
        kind: 'warning',
        title: 'Offline mode active',
        detail: 'Local OCR, matching, cabinet, and invoice checks continue working without internet.',
      });
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [pushToast]);

  // Initial hydration from IndexedDB
  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const [storedDs, storedHistory, storedCabinet, storedNotes] = await Promise.all([
        loadStoredDataset(),
        loadDatasetHistory(),
        loadCabinet(),
        loadNotifications(),
      ]);
      if (!mounted) return;
      const activeDs = storedDs ?? DEFAULT_DATASET;
      setDataset(activeDs);
      if (storedHistory.length > 0) {
        setDatasetHistory(storedHistory);
      } else {
        const initialHistory: DatasetHistoryEntry[] = [
          {
            version: activeDs.version,
            label: activeDs.label,
            snapshotDate: activeDs.snapshotDate,
            importedAt: new Date().toISOString(),
            alertCount: activeDs.alerts.length,
            newAlertsAdded: activeDs.alerts.length,
            cabinetItemsFlagged: 0,
          },
        ];
        setDatasetHistory(initialHistory);
      }
      setCabinet(storedCabinet);
      setNotifications(storedNotes);
      setStorageWarning(getStorageWarning());
      setReady(true);
    }
    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const triggerBrowserNotification = useCallback((title: string, body: string) => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: './favicon.svg' });
      } catch {
        // Ignore browser restriction errors
      }
    }
  }, []);

  const addToCabinet = useCallback(
    async ({
      fields,
      matchResult,
      thumbnailDataUrl,
      sourceMethod,
    }: {
      fields: ScanFields;
      matchResult: MatchResult;
      thumbnailDataUrl?: string;
      sourceMethod: CabinetItem['sourceMethod'];
    }): Promise<CabinetItem> => {
      const nowIso = new Date().toISOString();
      const timeline: CabinetTimelineEvent[] = [
        {
          id: `ev-${Date.now()}-1`,
          kind: 'saved',
          title: 'Saved to Medicine Cabinet',
          detail: `Batch ${fields.batchNo || 'Unknown'} checked against ${dataset.label} (${COPY.demoBadge}).`,
          date: nowIso,
        },
      ];

      if (matchResult.status === 'ALERT_FOUND' && matchResult.alert) {
        timeline.push({
          id: `ev-${Date.now()}-2`,
          kind: 'alert_published',
          title: `Alert listed (${matchResult.alert.alertMonth})`,
          detail: `${matchResult.alert.type} — ${matchResult.alert.product}. ${COPY.notOfficialNote}.`,
          date: matchResult.alert.publishedDate,
        });
      } else if (matchResult.status === 'POSSIBLE_MATCH') {
        timeline.push({
          id: `ev-${Date.now()}-2`,
          kind: 'possible_match',
          title: COPY.possibleMatchBanner,
          detail: matchResult.explanation.reason,
          date: nowIso,
        });
      }

      const item: CabinetItem = {
        id: `cab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        savedAt: nowIso,
        lastCheckedAt: nowIso,
        datasetVersionChecked: dataset.version,
        datasetSnapshotChecked: dataset.snapshotDate,
        thumbnailDataUrl,
        sourceMethod,
        fields: { ...fields },
        matchResult,
        timeline,
      };

      await saveCabinetItem(item);
      setStorageWarning(getStorageWarning());
      setCabinet((prev) => [item, ...prev]);

      pushToast({
        kind: matchResult.status === 'ALERT_FOUND' ? 'alert' : 'success',
        title: `Saved ${fields.batchNo} to cabinet`,
        detail: 'It will be rechecked automatically when alerts update.',
      });

      return item;
    },
    [dataset, pushToast]
  );

  const removeFromCabinet = useCallback(
    async (id: string) => {
      await deleteCabinetItem(id);
      setCabinet((prev) => prev.filter((item) => item.id !== id));
      pushToast({ kind: 'info', title: 'Removed from cabinet' });
    },
    [pushToast]
  );

  const recheckAllCabinet = useCallback(
    async (targetDataset?: AlertDataset) => {
      const ds = targetDataset ?? dataset;
      const nowIso = new Date().toISOString();
      const newlyFlagged: CabinetItem[] = [];
      const currentCabinet = await loadCabinet();

      const updatedItems = currentCabinet.map((item) => {
        const nextMatch = matchBatchAgainstDataset(item.fields, ds);
        const wasFlagged = item.matchResult.status === 'ALERT_FOUND';
        const isNowFlagged = nextMatch.status === 'ALERT_FOUND';
        const timeline = [...item.timeline];

        if (!wasFlagged && isNowFlagged && nextMatch.alert) {
          timeline.push({
            id: `ev-${Date.now()}-pub-${item.id}`,
            kind: 'alert_published',
            title: `Alert published (${nextMatch.alert.alertMonth})`,
            detail: `${nextMatch.alert.type} record published for batch ${nextMatch.alert.batchNo}. ${COPY.notOfficialNote}.`,
            date: nextMatch.alert.publishedDate,
          });
          timeline.push({
            id: `ev-${Date.now()}-flag-${item.id}`,
            kind: 'flagged_recheck',
            title: COPY.recheckFlaggedTitle,
            detail: `Flagged during automatic recheck against ${ds.label}. ${COPY.demoBadge}.`,
            date: nowIso,
          });
        } else if (nextMatch.status === 'POSSIBLE_MATCH' && item.matchResult.status !== 'POSSIBLE_MATCH') {
          timeline.push({
            id: `ev-${Date.now()}-pos-${item.id}`,
            kind: 'possible_match',
            title: COPY.possibleMatchBanner,
            detail: nextMatch.explanation.reason,
            date: nowIso,
          });
        } else if (item.datasetVersionChecked !== ds.version && !isNowFlagged) {
          timeline.push({
            id: `ev-${Date.now()}-chk-${item.id}`,
            kind: 'rechecked_clear',
            title: `Rechecked (${ds.snapshotDate})`,
            detail: COPY.noMatchExact(ds.snapshotDate),
            date: nowIso,
          });
        }

        const updated: CabinetItem = {
          ...item,
          lastCheckedAt: nowIso,
          datasetVersionChecked: ds.version,
          datasetSnapshotChecked: ds.snapshotDate,
          matchResult: nextMatch,
          timeline,
        };

        if (!wasFlagged && isNowFlagged) {
          newlyFlagged.push(updated);
        }
        return updated;
      });

      if (updatedItems.length > 0) {
        await saveCabinetItemsBulk(updatedItems);
        setStorageWarning(getStorageWarning());
        setCabinet(updatedItems);
      }

      if (newlyFlagged.length > 0) {
        const batchList = newlyFlagged.map((i) => i.fields.batchNo).join(', ');
        const note: AppNotification = {
          id: `note-${Date.now()}`,
          kind: 'alert',
          title: `${COPY.recheckFlaggedTitle} (${newlyFlagged.length})`,
          message: `Recheck against ${ds.label} flagged saved batch(es): ${batchList}. ${COPY.demoBadge} — ${COPY.notOfficialNote}.`,
          createdAt: nowIso,
          read: false,
          route: '/cabinet',
        };
        await saveNotification(note);
        setNotifications((prev) => [note, ...prev]);
        pushToast({
          kind: 'alert',
          title: `${newlyFlagged.length} saved item(s) now flagged`,
          detail: batchList,
        });
        triggerBrowserNotification(note.title, note.message);
      } else if (!targetDataset) {
        pushToast({
          kind: 'info',
          title: `Rechecked ${updatedItems.length} cabinet item(s)`,
          detail: `No new matches in ${ds.snapshotDate}.`,
        });
      }

      return { newlyFlagged, updatedItems };
    },
    [dataset, pushToast, triggerBrowserNotification]
  );

  const applyNewDataset = useCallback(
    async (newDataset: AlertDataset): Promise<DatasetImportSummary> => {
      const diff = computeDatasetDiff(dataset, newDataset);
      await saveStoredDataset(newDataset);
      setDataset(newDataset);

      const { newlyFlagged } = await recheckAllCabinet(newDataset);
      const importedAt = new Date().toISOString();

      const summary: DatasetImportSummary = {
        label: newDataset.label,
        newAlertsCount: diff.newAlerts.length,
        cabinetFlaggedCount: newlyFlagged.length,
        flaggedBatches: newlyFlagged.map((i) => i.fields.batchNo),
        importedAt,
      };
      setLastImportSummary(summary);

      const entry: DatasetHistoryEntry = {
        version: newDataset.version,
        label: newDataset.label,
        snapshotDate: newDataset.snapshotDate,
        importedAt,
        alertCount: newDataset.alerts.length,
        newAlertsAdded: diff.newAlerts.length,
        cabinetItemsFlagged: newlyFlagged.length,
      };
      const nextHistory = [entry, ...datasetHistory].slice(0, 15);
      setDatasetHistory(nextHistory);
      await saveDatasetHistory(nextHistory);

      const updateNote: AppNotification = {
        id: `upd-${Date.now()}`,
        kind: newlyFlagged.length > 0 ? 'alert' : 'update',
        title: `Loaded ${newDataset.label}`,
        message: `${diff.newAlerts.length} new alert(s), ${newlyFlagged.length} item(s) in your cabinet are now flagged. ${COPY.demoBadge}.`,
        createdAt: importedAt,
        read: false,
        route: newlyFlagged.length > 0 ? '/cabinet' : '/alerts',
      };
      await saveNotification(updateNote);
      setNotifications((prev) => [updateNote, ...prev]);

      pushToast({
        kind: newlyFlagged.length > 0 ? 'alert' : 'success',
        title: `Alerts updated (${newDataset.snapshotDate})`,
        detail: `${diff.newAlerts.length} new alerts · ${newlyFlagged.length} cabinet items now flagged`,
      });

      return summary;
    },
    [dataset, datasetHistory, pushToast, recheckAllCabinet]
  );

  const loadDec2026Update = useCallback(async () => {
    return applyNewDataset(DEC_2026_DATASET);
  }, [applyNewDataset]);

  const resetToNov2026Baseline = useCallback(async () => {
    await saveStoredDataset(NOV_2026_DATASET);
    setDataset(NOV_2026_DATASET);
    setLastImportSummary(null);
    await recheckAllCabinet(NOV_2026_DATASET);
    pushToast({
      kind: 'info',
      title: 'Reset to 25 Nov 2026 baseline',
      detail: 'Demo dataset reset to v1 (25 entries).',
    });
  }, [pushToast, recheckAllCabinet]);

  const markNotificationsRead = useCallback(async () => {
    await markAllNotificationsRead(notifications);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [notifications]);

  const clearImportSummary = useCallback(() => setLastImportSummary(null), []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      dataset,
      datasetHistory,
      cabinet,
      notifications,
      toasts,
      isOnline,
      storageWarning,
      lastImportSummary,
      chemistMode,
      setChemistMode,
      pushToast,
      dismissToast,
      addToCabinet,
      removeFromCabinet,
      recheckAllCabinet,
      applyNewDataset,
      loadDec2026Update,
      resetToNov2026Baseline,
      markNotificationsRead,
      clearImportSummary,
      pendingScanBatch,
      setPendingScanBatch,
    }),
    [
      ready,
      dataset,
      datasetHistory,
      cabinet,
      notifications,
      toasts,
      isOnline,
      storageWarning,
      lastImportSummary,
      chemistMode,
      pushToast,
      dismissToast,
      addToCabinet,
      removeFromCabinet,
      recheckAllCabinet,
      applyNewDataset,
      loadDec2026Update,
      resetToNov2026Baseline,
      markNotificationsRead,
      clearImportSummary,
      pendingScanBatch,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}


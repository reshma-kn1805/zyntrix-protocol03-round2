import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  AlertDataset,
  AppNotification,
  CabinetItem,
  DatasetHistoryEntry,
} from '../types';

interface BatchGuardDB extends DBSchema {
  cabinet: {
    key: string;
    value: CabinetItem;
  };
  notifications: {
    key: string;
    value: AppNotification;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'batchguard-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<BatchGuardDB>> | null = null;
let storageDegradedReason: string | null = null;

// In-memory fallback so the app remains usable if IndexedDB is blocked (e.g., private browsing)
const memCabinet = new Map<string, CabinetItem>();
const memNotifications = new Map<string, AppNotification>();
const memMeta = new Map<string, unknown>();

export function getStorageWarning(): string | null {
  return storageDegradedReason;
}

async function getDb(): Promise<IDBPDatabase<BatchGuardDB> | null> {
  if (typeof indexedDB === 'undefined') {
    storageDegradedReason = 'IndexedDB is unavailable in this browser. Changes are kept in memory for this session only.';
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<BatchGuardDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('cabinet')) {
          db.createObjectStore('cabinet', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('notifications')) {
          db.createObjectStore('notifications', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  try {
    return await dbPromise;
  } catch (err) {
    storageDegradedReason = `Local storage could not be opened (${err instanceof Error ? err.message : 'unknown error'}). Using temporary session memory.`;
    return null;
  }
}

export async function loadCabinet(): Promise<CabinetItem[]> {
  const db = await getDb();
  if (!db) return Array.from(memCabinet.values());
  try {
    const items = await db.getAll('cabinet');
    return items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch (err) {
    storageDegradedReason = `Failed to read saved cabinet: ${err instanceof Error ? err.message : 'unknown error'}.`;
    return Array.from(memCabinet.values());
  }
}

export async function saveCabinetItem(item: CabinetItem): Promise<void> {
  memCabinet.set(item.id, item);
  const db = await getDb();
  if (!db) return;
  try {
    await db.put('cabinet', item);
  } catch (err) {
    storageDegradedReason = `Could not persist item to IndexedDB: ${err instanceof Error ? err.message : 'storage quota exceeded'}.`;
    throw err;
  }
}

export async function saveCabinetItemsBulk(items: CabinetItem[]): Promise<void> {
  for (const item of items) memCabinet.set(item.id, item);
  const db = await getDb();
  if (!db) return;
  try {
    const tx = db.transaction('cabinet', 'readwrite');
    await Promise.all([...items.map((i) => tx.store.put(i)), tx.done]);
  } catch (err) {
    storageDegradedReason = `Could not persist updated cabinet items: ${err instanceof Error ? err.message : 'unknown error'}.`;
    throw err;
  }
}

export async function deleteCabinetItem(id: string): Promise<void> {
  memCabinet.delete(id);
  const db = await getDb();
  if (!db) return;
  await db.delete('cabinet', id);
}

export async function loadNotifications(): Promise<AppNotification[]> {
  const db = await getDb();
  if (!db) return Array.from(memNotifications.values());
  try {
    const list = await db.getAll('notifications');
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return Array.from(memNotifications.values());
  }
}

export async function saveNotification(note: AppNotification): Promise<void> {
  memNotifications.set(note.id, note);
  const db = await getDb();
  if (!db) return;
  await db.put('notifications', note);
}

export async function markAllNotificationsRead(notes: AppNotification[]): Promise<void> {
  const updated = notes.map((n) => ({ ...n, read: true }));
  for (const n of updated) memNotifications.set(n.id, n);
  const db = await getDb();
  if (!db) return;
  const tx = db.transaction('notifications', 'readwrite');
  await Promise.all([...updated.map((n) => tx.store.put(n)), tx.done]);
}

export async function loadStoredDataset(): Promise<AlertDataset | null> {
  const db = await getDb();
  if (!db) return (memMeta.get('dataset') as AlertDataset) ?? null;
  try {
    return ((await db.get('meta', 'dataset')) as AlertDataset | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveStoredDataset(dataset: AlertDataset): Promise<void> {
  memMeta.set('dataset', dataset);
  const db = await getDb();
  if (!db) return;
  await db.put('meta', dataset, 'dataset');
}

export async function loadDatasetHistory(): Promise<DatasetHistoryEntry[]> {
  const db = await getDb();
  if (!db) return (memMeta.get('datasetHistory') as DatasetHistoryEntry[]) ?? [];
  try {
    return ((await db.get('meta', 'datasetHistory')) as DatasetHistoryEntry[] | undefined) ?? [];
  } catch {
    return [];
  }
}

export async function saveDatasetHistory(history: DatasetHistoryEntry[]): Promise<void> {
  memMeta.set('datasetHistory', history);
  const db = await getDb();
  if (!db) return;
  await db.put('meta', history, 'datasetHistory');
}


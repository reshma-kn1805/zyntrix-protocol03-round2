import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  Upload,
  Search,
  RefreshCw,
  FlaskConical,
  Bell,
  History,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AlertType } from '../types';
import { COPY } from '../config/copy';
import { APP_CONFIG } from '../config/app';
import { parseAndValidateAlertCsv, parseAndValidateAlertJson } from '../lib/datasetLoader';
import { formatDateTime } from '../lib/dateUtils';
import { SafetyNote } from '../components/SafetyNote';

export const AlertsPage: React.FC = () => {
  const {
    dataset,
    datasetHistory,
    lastImportSummary,
    loadDec2026Update,
    resetToNov2026Baseline,
    applyNewDataset,
    pushToast,
    isOnline,
  } = useApp();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AlertType>('ALL');
  const [importError, setImportError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateUrl, setUpdateUrl] = useState<string>(APP_CONFIG.defaultUpdateUrl);
  const [checkingRemote, setCheckingRemote] = useState(false);
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const filteredAlerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.alerts.filter((a) => {
      if (typeFilter !== 'ALL' && a.type !== typeFilter) return false;
      if (!q) return true;
      return (
        a.batchNo.toLowerCase().includes(q) ||
        a.product.toLowerCase().includes(q) ||
        a.manufacturer.toLowerCase().includes(q) ||
        a.alertMonth.toLowerCase().includes(q)
      );
    });
  }, [dataset, query, typeFilter]);

  const nsqCount = dataset.alerts.filter((a) => a.type === 'NSQ').length;
  const spuriousCount = dataset.alerts.filter((a) => a.type === 'SPURIOUS').length;

  const handleLoadDecSample = async () => {
    setImportError(null);
    setUpdating(true);
    try {
      await loadDec2026Update();
    } finally {
      setUpdating(false);
    }
  };

  const handleFileImport = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();
      const parsed = lower.endsWith('.csv')
        ? parseAndValidateAlertCsv(text)
        : parseAndValidateAlertJson(text);

      if (!parsed.ok || !parsed.dataset) {
        setImportError(parsed.error || 'Could not validate alert dataset file.');
        pushToast({ kind: 'alert', title: 'Invalid alert file', detail: parsed.error });
        return;
      }
      await applyNewDataset(parsed.dataset);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to read file.';
      setImportError(msg);
      pushToast({ kind: 'alert', title: 'Import failed', detail: msg });
    }
  };

  const handleCheckRemoteUpdates = async () => {
    setImportError(null);
    if (!isOnline) {
      pushToast({
        kind: 'warning',
        title: 'Offline mode',
        detail: 'Cannot reach remote feed while offline. Using local dataset snapshot.',
      });
      return;
    }
    if (!updateUrl.trim()) {
      pushToast({
        kind: 'info',
        title: 'No remote feed URL configured',
        detail: 'Use "Load Dec 2026 sample update" or upload a JSON/CSV alert file below.',
      });
      return;
    }
    setCheckingRemote(true);
    try {
      const res = await fetch(updateUrl.trim(), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const parsed = parseAndValidateAlertJson(text);
      if (!parsed.ok || !parsed.dataset) {
        throw new Error(parsed.error || 'Remote JSON schema invalid');
      }
      await applyNewDataset(parsed.dataset);
    } catch (err) {
      const msg = `Remote update unavailable (${err instanceof Error ? err.message : 'network error'}). Continuing with ${dataset.label}.`;
      setImportError(msg);
      pushToast({ kind: 'warning', title: 'Update check fell back gracefully', detail: msg });
    } finally {
      setCheckingRemote(false);
    }
  };

  const requestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      pushToast({
        kind: perm === 'granted' ? 'success' : 'info',
        title: perm === 'granted' ? 'Browser alerts enabled' : 'Browser alerts not enabled',
      });
    } catch {
      pushToast({ kind: 'warning', title: 'Notification permission unavailable' });
    }
  };

  return (
    <div className="stack-lg animate-fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">CDSCO Alerts Centre</h1>
          <p className="page-subtitle">
            Active snapshot: <strong>{dataset.label}</strong> · {dataset.alerts.length} records ({nsqCount} NSQ · {spuriousCount} Spurious).
          </p>
        </div>
        <span className="badge badge-demo-light">
          <FlaskConical size={14} />
          {COPY.demoBadge}
        </span>
      </div>

      {/* Mandatory Demo / Non-official Alert Notice */}
      <div className="status-banner status-banner-caution" style={{ padding: '0.85rem 1.15rem' }}>
        <div className="row-wrap" style={{ fontSize: 'var(--text-sm)' }}>
          <FlaskConical size={17} />
          <strong>{COPY.demoBadge}:</strong>
          <span>{COPY.notOfficialNote}. All manufacturers and records are fictional entries modelled on CDSCO alert formats.</span>
        </div>
      </div>

      {/* Diff summary after import */}
      {lastImportSummary && (
        <div
          className={`status-banner ${lastImportSummary.cabinetFlaggedCount > 0 ? 'status-banner-alert' : 'status-banner-mint'}`}
          role="status"
        >
          <div className="row-between">
            <div className="row-wrap">
              {lastImportSummary.cabinetFlaggedCount > 0 ? (
                <AlertTriangle size={20} />
              ) : (
                <CheckCircle2 size={20} />
              )}
              <strong>
                {lastImportSummary.newAlertsCount} new alerts, {lastImportSummary.cabinetFlaggedCount} items in your cabinet are now flagged
              </strong>
            </div>
            {lastImportSummary.cabinetFlaggedCount > 0 && (
              <Link to="/cabinet" className="btn btn-danger-outline btn-sm">
                View flagged cabinet items
                <ArrowRight size={15} />
              </Link>
            )}
          </div>
          <p style={{ fontSize: 'var(--text-sm)' }}>
            Loaded snapshot: <strong>{lastImportSummary.label}</strong> ({formatDateTime(lastImportSummary.importedAt)}). {COPY.demoBadge}.
          </p>
        </div>
      )}

      {/* Import Controls */}
      <section className="card stack-md" aria-labelledby="import-heading">
        <div className="row-between">
          <h2 id="import-heading" style={{ fontSize: 'var(--text-h2)' }}>
            Import updated alerts
          </h2>
          {notifPerm !== 'unsupported' && notifPerm !== 'granted' && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void requestBrowserNotifications()}>
              <Bell size={15} />
              Enable browser notifications
            </button>
          )}
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={updating || dataset.version === 'v2-dec2026'}
            onClick={() => void handleLoadDecSample()}
          >
            <RefreshCw size={18} />
            {dataset.version === 'v2-dec2026'
              ? 'Dec 2026 sample update loaded'
              : updating
                ? 'Loading…'
                : 'Load Dec 2026 sample update'}
          </button>

          <label className="btn btn-secondary btn-lg" style={{ cursor: 'pointer' }}>
            <Upload size={18} />
            Upload JSON or CSV
            <input
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="sr-only"
              onChange={(e) => {
                void handleFileImport(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>

          {dataset.version !== 'v1-nov2026' && (
            <button type="button" className="btn btn-ghost" onClick={() => void resetToNov2026Baseline()}>
              <RotateCcw size={16} />
              Reset to 25 Nov 2026
            </button>
          )}
        </div>

        {/* Optional remote feed URL check */}
        <div className="row-wrap" style={{ paddingTop: '0.25rem' }}>
          <input
            type="url"
            className="input"
            style={{ flex: '1 1 260px' }}
            placeholder="Optional remote CDSCO-compatible JSON feed URL…"
            value={updateUrl}
            onChange={(e) => setUpdateUrl(e.target.value)}
            aria-label="Remote update URL"
          />
          <button
            type="button"
            className="btn btn-secondary"
            disabled={checkingRemote}
            onClick={() => void handleCheckRemoteUpdates()}
          >
            <RefreshCw size={16} />
            {checkingRemote ? 'Checking…' : 'Check for updates'}
          </button>
        </div>

        {importError && (
          <div className="status-banner status-banner-alert" role="alert" style={{ padding: '0.8rem 1rem' }}>
            <strong style={{ fontSize: 'var(--text-sm)' }}>Import validation error</strong>
            <span style={{ fontSize: 'var(--text-sm)' }}>{importError}</span>
          </div>
        )}
      </section>

      {/* Search & Filters */}
      <section className="card stack-md">
        <div className="row-between">
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={18}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 40 }}
              placeholder="Search batch, product, manufacturer, or month…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search alert records"
            />
          </div>
          <div className="row-wrap" role="tablist" aria-label="Filter alert type">
            {(
              [
                { id: 'ALL', label: `All (${dataset.alerts.length})` },
                { id: 'NSQ', label: `NSQ (${nsqCount})` },
                { id: 'SPURIOUS', label: `Spurious (${spuriousCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={typeFilter === t.id}
                className={`btn btn-sm ${typeFilter === t.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTypeFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Records list (responsive cards/table hybrid) */}
        <div className="stack-sm">
          {filteredAlerts.map((alert) => {
            const isDecNew = alert.alertMonth === 'Dec 2026';
            return (
              <article
                key={alert.id}
                style={{
                  padding: '0.95rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${isDecNew ? 'var(--alert-red-border)' : 'var(--border)'}`,
                  background: isDecNew ? '#FFF9F9' : 'var(--surface-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}
              >
                <div className="row-between">
                  <div className="row-wrap">
                    <span className="font-mono" style={{ fontWeight: 800, fontSize: '1.02rem' }}>
                      {alert.batchNo}
                    </span>
                    <span className={`badge ${alert.type === 'SPURIOUS' ? 'badge-caution' : 'badge-alert'}`}>
                      <ShieldAlert size={13} />
                      {alert.type}
                    </span>
                    {isDecNew && <span className="badge badge-lavender">New · Dec 2026</span>}
                    <span className="badge badge-demo-light">{COPY.demoBadge}</span>
                  </div>
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)', fontWeight: 600 }}>
                    {alert.alertMonth} · {alert.publishedDate}
                  </span>
                </div>
                <div style={{ fontWeight: 700, color: 'var(--text)' }}>{alert.product}</div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  {alert.manufacturer} · Source: {alert.source}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                  {alert.note} ({COPY.notOfficialNote})
                </div>
              </article>
            );
          })}
          {filteredAlerts.length === 0 && (
            <div className="empty-state">
              <p>No alert records match your search.</p>
            </div>
          )}
        </div>
      </section>

      {/* Version History */}
      <section className="card stack-md" aria-labelledby="history-heading">
        <h2 id="history-heading" className="row-wrap" style={{ fontSize: 'var(--text-h3)' }}>
          <History size={20} style={{ color: 'var(--primary)' }} />
          Dataset version history
        </h2>
        <div className="stack-sm">
          {datasetHistory.map((h, idx) => (
            <div
              key={`${h.version}-${idx}`}
              className="row-between"
              style={{
                padding: '0.7rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
                background: idx === 0 ? 'var(--primary-soft)' : 'var(--surface-subtle)',
                fontSize: 'var(--text-sm)',
              }}
            >
              <div>
                <strong>{h.label}</strong> ({h.alertCount} alerts)
                <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>
                  Imported {formatDateTime(h.importedAt)} · +{h.newAlertsAdded} new · {h.cabinetItemsFlagged} cabinet flagged
                </div>
              </div>
              {idx === 0 && <span className="badge badge-info">Active</span>}
            </div>
          ))}
        </div>
      </section>

      <SafetyNote />
    </div>
  );
};


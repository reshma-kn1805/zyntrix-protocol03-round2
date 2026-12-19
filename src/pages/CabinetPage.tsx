import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Search,
  RefreshCw,
  AlertTriangle,
  Info,
  Clock,
  Trash2,
  X,
  ScanLine,
  FlaskConical,
  CalendarClock,
  Pill,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CabinetItem } from '../types';
import { COPY } from '../config/copy';
import { formatDateTime, getExpiryInfo } from '../lib/dateUtils';
import { MatchExplainer } from '../components/MatchExplainer';
import { SafetyNote } from '../components/SafetyNote';

type CabinetFilter = 'all' | 'flagged' | 'nomatch' | 'expiring';

export const CabinetPage: React.FC = () => {
  const { cabinet, dataset, recheckAllCabinet, removeFromCabinet, storageWarning } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CabinetFilter>('all');
  const [rechecking, setRechecking] = useState(false);
  const [selected, setSelected] = useState<CabinetItem | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cabinet.filter((item) => {
      const isFlagged =
        item.matchResult.status === 'ALERT_FOUND' || item.matchResult.status === 'POSSIBLE_MATCH';
      const exp = getExpiryInfo(item.fields.expDate);
      const isExpiring = exp.state === 'expired' || exp.state === 'expiring-soon';

      if (filter === 'flagged' && !isFlagged) return false;
      if (filter === 'nomatch' && isFlagged) return false;
      if (filter === 'expiring' && !isExpiring) return false;

      if (!q) return true;
      return (
        item.fields.batchNo.toLowerCase().includes(q) ||
        item.fields.product.toLowerCase().includes(q) ||
        item.fields.manufacturer.toLowerCase().includes(q)
      );
    });
  }, [cabinet, query, filter]);

  const counts = useMemo(() => {
    let flagged = 0;
    let nomatch = 0;
    let expiring = 0;
    for (const item of cabinet) {
      if (item.matchResult.status === 'ALERT_FOUND' || item.matchResult.status === 'POSSIBLE_MATCH') {
        flagged++;
      } else {
        nomatch++;
      }
      const exp = getExpiryInfo(item.fields.expDate);
      if (exp.state === 'expired' || exp.state === 'expiring-soon') expiring++;
    }
    return { all: cabinet.length, flagged, nomatch, expiring };
  }, [cabinet]);

  const handleRecheck = async () => {
    setRechecking(true);
    try {
      const { updatedItems } = await recheckAllCabinet();
      if (selected) {
        const refreshed = updatedItems.find((i) => i.id === selected.id);
        if (refreshed) setSelected(refreshed);
      }
    } finally {
      setRechecking(false);
    }
  };

  return (
    <div className="stack-lg animate-fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Medicine Cabinet</h1>
          <p className="page-subtitle">
            Every saved medicine is stored privately on this device and rechecked automatically against {dataset.label}.
          </p>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={rechecking || cabinet.length === 0}
            onClick={() => void handleRecheck()}
          >
            <RefreshCw size={17} className={rechecking ? 'spin-icon' : undefined} />
            {rechecking ? 'Rechecking…' : 'Recheck All'}
          </button>
          <Link to="/scan" className="btn btn-primary">
            <ScanLine size={17} />
            Add Medicine
          </Link>
        </div>
      </div>

      {storageWarning && (
        <div className="status-banner status-banner-caution" role="alert">
          <span className="row-wrap" style={{ fontSize: 'var(--text-sm)' }}>
            <AlertTriangle size={16} />
            {storageWarning}
          </span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="card stack-md">
        <div className="row-between" style={{ gap: '0.75rem' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={18}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--muted)',
              }}
              aria-hidden="true"
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 40 }}
              placeholder="Search batch number, product, or manufacturer…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search cabinet"
            />
          </div>
          <div className="row-wrap" role="tablist" aria-label="Filter cabinet items">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'flagged', label: `Flagged (${counts.flagged})` },
                { id: 'nomatch', label: `No match (${counts.nomatch})` },
                { id: 'expiring', label: `Expiring (${counts.expiring})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={`btn btn-sm ${filter === f.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cabinet List */}
      {cabinet.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <Package size={28} />
          </div>
          <h2 style={{ fontSize: 'var(--text-h3)', color: 'var(--text)' }}>Your cabinet is empty</h2>
          <p style={{ maxWidth: 460 }}>
            Scan a medicine strip (or pick a demo strip like <span className="font-mono">MET24088</span>) and save it here to track retroactive alert updates.
          </p>
          <Link to="/scan" className="btn btn-primary btn-lg">
            <ScanLine size={18} />
            Scan Medicine
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <p>No saved items match your search or filter.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid-auto-md">
          {filtered.map((item) => {
            const isAlert = item.matchResult.status === 'ALERT_FOUND';
            const isPossible = item.matchResult.status === 'POSSIBLE_MATCH';
            const exp = getExpiryInfo(item.fields.expDate);
            const wasRetroFlagged = item.timeline.some((e) => e.kind === 'flagged_recheck');

            return (
              <article
                key={item.id}
                className="card card-hover stack-sm"
                style={{
                  borderColor: isAlert
                    ? 'var(--alert-red-border)'
                    : isPossible
                      ? 'var(--caution-amber-border)'
                      : 'var(--border)',
                  background: isAlert ? '#FFF8F8' : 'var(--surface)',
                }}
              >
                <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  <div className="row-wrap" style={{ flexWrap: 'nowrap', minWidth: 0, flex: 1 }}>
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.fields.product || item.fields.batchNo}
                        style={{
                          width: 56,
                          height: 44,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          width: 56,
                          height: 44,
                          borderRadius: 8,
                          background: 'var(--primary-soft)',
                          color: 'var(--primary)',
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Pill size={22} />
                      </span>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="font-mono" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                        {item.fields.batchNo}
                      </div>
                      <div
                        style={{
                          fontSize: 'var(--text-sm)',
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.fields.product || 'Unnamed medicine'}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '0.875rem', color: 'var(--muted)' }}>
                  {item.fields.manufacturer || 'Manufacturer not recorded'}
                </div>

                <div className="row-wrap">
                  {isAlert ? (
                    <span className="badge badge-alert">
                      <AlertTriangle size={13} /> Flagged ({item.matchResult.alert?.type ?? 'NSQ'})
                    </span>
                  ) : isPossible ? (
                    <span className="badge badge-caution">
                      <AlertTriangle size={13} /> Possible match
                    </span>
                  ) : (
                    <span className="badge badge-info">
                      <Info size={13} /> No match
                    </span>
                  )}

                  {exp.state === 'expired' && (
                    <span className="badge badge-alert">
                      <Clock size={13} /> {exp.label}
                    </span>
                  )}
                  {exp.state === 'expiring-soon' && (
                    <span className="badge badge-caution">
                      <Clock size={13} /> {exp.label}
                    </span>
                  )}
                  {exp.state === 'valid' && (
                    <span className="badge badge-neutral">
                      <Clock size={13} /> {exp.label}
                    </span>
                  )}
                </div>

                {wasRetroFlagged && (
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--alert-red-dark)' }}>
                    {COPY.recheckFlaggedTitle}
                  </div>
                )}

                <div className="row-wrap" style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                  <span className="badge badge-demo-light" style={{ fontSize: '0.78rem' }}>
                    {COPY.demoBadge}
                  </span>
                  <span>Checked {formatDateTime(item.lastCheckedAt)}</span>
                </div>

                <div className="row-between" style={{ marginTop: 'auto', paddingTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelected(item)}
                  >
                    <CalendarClock size={15} />
                    Details &amp; timeline
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label={`Remove ${item.fields.batchNo}`}
                    onClick={() => void removeFromCabinet(item.id)}
                  >
                    <Trash2 size={18} style={{ color: 'var(--muted)' }} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Drawer with Retroactive Timeline */}
      {selected && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selected.fields.batchNo}`}
          onClick={() => setSelected(null)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <div className="row-wrap">
                  <span className="font-mono" style={{ fontWeight: 800, fontSize: '1.2rem' }}>
                    {selected.fields.batchNo}
                  </span>
                  <span className="badge badge-demo-light">
                    <FlaskConical size={13} />
                    {COPY.demoBadge}
                  </span>
                </div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                  {selected.fields.product}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setSelected(null)}
                aria-label="Close drawer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="drawer-body stack-md">
              <div
                className={`status-banner ${
                  selected.matchResult.status === 'ALERT_FOUND'
                    ? 'status-banner-alert'
                    : selected.matchResult.status === 'POSSIBLE_MATCH'
                      ? 'status-banner-caution'
                      : 'status-banner-info'
                }`}
              >
                <strong style={{ fontSize: '1.05rem' }}>{selected.matchResult.headline}</strong>
                <span style={{ fontSize: 'var(--text-sm)' }}>
                  {COPY.notOfficialNote} · Snapshot checked: {selected.datasetSnapshotChecked}
                </span>
              </div>

              {/* Retroactive Timeline */}
              <section className="card stack-sm" aria-label="Monitoring timeline">
                <h3 style={{ fontSize: 'var(--text-h3)' }}>History &amp; retroactive timeline</h3>
                <ol style={{ listStyle: 'none', margin: 0, padding: '0.25rem 0 0 0.75rem', borderLeft: '2px solid var(--border-strong)', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  {selected.timeline.map((ev) => {
                    const color =
                      ev.kind === 'flagged_recheck' || ev.kind === 'alert_published'
                        ? 'var(--alert-red)'
                        : ev.kind === 'possible_match'
                          ? 'var(--caution-amber)'
                          : 'var(--primary)';
                    return (
                      <li key={ev.id} style={{ position: 'relative', paddingLeft: '0.9rem' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            left: -13,
                            top: 5,
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            background: color,
                            border: '2px solid #FFFFFF',
                          }}
                        />
                        <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{ev.title}</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{ev.detail}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: 2 }}>
                          {formatDateTime(ev.date)}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <MatchExplainer result={selected.matchResult} />
              <SafetyNote compact />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


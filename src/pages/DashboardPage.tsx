import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ScanLine,
  Package,
  ShieldAlert,
  Building2,
  ArrowRight,
  Bell,
  AlertTriangle,
  Clock,
  Info,
  FlaskConical,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COPY } from '../config/copy';
import { getExpiryInfo, formatShortDate } from '../lib/dateUtils';
import { SafetyNote } from '../components/SafetyNote';
import { CountUp } from '../components/CountUp';

const HeroBlisterSvg: React.FC = () => (
  <svg
    width="86"
    height="54"
    viewBox="0 0 86 54"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="82" height="50" rx="10" fill="rgba(255,255,255,0.1)" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
    {[16, 43, 70].map((cx) =>
      [18, 36].map((cy) => (
        <g key={`${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="6.5" fill="rgba(29,95,224,0.45)" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
          <line x1={cx - 3.5} y1={cy} x2={cx + 3.5} y2={cy} stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
        </g>
      ))
    )}
  </svg>
);

const HeroCapsuleSvg: React.FC = () => (
  <svg
    width="62"
    height="32"
    viewBox="0 0 62 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <g transform="rotate(-12 31 16)">
      <rect x="6" y="6" width="50" height="20" rx="10" fill="#1D5FE0" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" />
      <path d="M31 6h15a10 10 0 0 1 0 20H31V6Z" fill="#22D3EE" />
    </g>
  </svg>
);

export const DashboardPage: React.FC = () => {
  const {
    ready,
    dataset,
    cabinet,
    notifications,
    lastImportSummary,
    markNotificationsRead,
  } = useApp();

  const stats = useMemo(() => {
    const flagged = cabinet.filter((i) => i.matchResult.status === 'ALERT_FOUND');
    const possible = cabinet.filter((i) => i.matchResult.status === 'POSSIBLE_MATCH');
    const expiring = cabinet.filter((i) => {
      const info = getExpiryInfo(i.fields.expDate);
      return info.state === 'expired' || info.state === 'expiring-soon';
    });
    const nsqCount = dataset.alerts.filter((a) => a.type === 'NSQ').length;
    const spuriousCount = dataset.alerts.filter((a) => a.type === 'SPURIOUS').length;
    return { flagged, possible, expiring, nsqCount, spuriousCount };
  }, [cabinet, dataset]);

  const unreadNotes = notifications.filter((n) => !n.read);
  const recentScans = cabinet.slice(0, 4);

  if (!ready) {
    return (
      <div className="stack-lg">
        <div className="skeleton" style={{ height: 220, borderRadius: 20 }} />
        <div className="grid-auto-sm">
          <div className="skeleton" style={{ height: 110, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 110, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 110, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 110, borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="stack-lg animate-fade-up">
      {/* Update banner after recheck flags items */}
      {lastImportSummary && lastImportSummary.cabinetFlaggedCount > 0 && (
        <div className="status-banner status-banner-alert" role="alert">
          <div className="row-between">
            <div className="row-wrap">
              <AlertTriangle size={22} aria-hidden="true" />
              <strong>
                {COPY.recheckFlaggedTitle}: {lastImportSummary.cabinetFlaggedCount} saved item(s) flagged
              </strong>
              <span className="badge badge-demo-light">{COPY.demoBadge}</span>
            </div>
            <Link to="/cabinet" className="btn btn-danger-outline btn-sm">
              Review cabinet
              <ArrowRight size={16} />
            </Link>
          </div>
          <p style={{ fontSize: 'var(--text-sm)' }}>
            Loaded {lastImportSummary.label}. Affected batch(es):{' '}
            <span className="font-mono" style={{ fontWeight: 700 }}>
              {lastImportSummary.flaggedBatches.join(', ')}
            </span>
            . {COPY.notOfficialNote}.
          </p>
        </div>
      )}

      {/* Hero Section */}
      <section className="hero-card" aria-label="BatchGuard overview">
        <div className="hero-grid">
          <div>
            <div className="row-wrap">
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.32rem 0.7rem',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(34, 211, 238, 0.14)',
                  border: '1px solid rgba(34, 211, 238, 0.35)',
                  color: '#A5F3FC',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(34, 211, 238, 0.2)',
                    animation: 'shield-pulse 2.6s ease-in-out infinite',
                  }}
                >
                  <Shield size={14} style={{ color: '#22D3EE' }} aria-hidden="true" />
                </span>
                CDSCO Quality Alert Monitor
              </span>
              <span className="badge badge-demo">
                <FlaskConical size={14} aria-hidden="true" />
                {COPY.demoBadge}
              </span>
            </div>

            <h1 className="hero-title">{COPY.heroHeading}</h1>
            <p className="hero-subtitle">{COPY.heroSubheading}</p>

            <div className="hero-actions">
              <Link to="/scan" className="btn btn-primary btn-lg">
                <ScanLine size={20} aria-hidden="true" />
                Scan Medicine
              </Link>
              <Link
                to="/chemist"
                className="btn btn-lg"
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  color: '#FFFFFF',
                  borderColor: 'rgba(255,255,255,0.26)',
                }}
              >
                <Building2 size={20} aria-hidden="true" />
                Chemist Mode
              </Link>
            </div>
          </div>

          <div className="hero-glass-panel">
            <div className="row-between">
              <HeroBlisterSvg />
              <HeroCapsuleSvg />
            </div>
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: '0.75rem' }}>
              <div style={{ fontSize: '0.875rem', color: '#B7CCE6' }}>Active Snapshot</div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#FFFFFF', marginTop: 2 }}>
                {dataset.label}
              </div>
              <div style={{ fontSize: '0.875rem', color: '#CFE0F5', marginTop: 4 }}>
                {dataset.alerts.length} sample alerts ({stats.nsqCount} NSQ · {stats.spuriousCount} Spurious)
              </div>
              <div style={{ fontSize: '0.82rem', color: '#FFD699', marginTop: 4 }}>
                {COPY.notOfficialNote}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Quick-Action Cards */}
      <section aria-label="Quick actions" className="grid-auto-md stagger-grid">
        <Link to="/scan" className="card card-hover stack-sm" style={{ borderTop: '3px solid var(--primary)' }}>
          <div className="row-between">
            <span
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--primary-soft)',
                color: 'var(--primary)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ScanLine size={22} aria-hidden="true" />
            </span>
            <ArrowRight size={18} style={{ color: 'var(--muted)' }} aria-hidden="true" />
          </div>
          <h2 style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>Scan Medicine</h2>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
            Capture, upload, or test demo strips with offline OCR and batch matching.
          </p>
        </Link>

        <Link to="/cabinet" className="card card-hover stack-sm" style={{ borderTop: '3px solid var(--teal-text)' }}>
          <div className="row-between">
            <span
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--teal-soft)',
                color: 'var(--teal-text)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Package size={22} aria-hidden="true" />
            </span>
            <ArrowRight size={18} style={{ color: 'var(--muted)' }} aria-hidden="true" />
          </div>
          <h2 style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>Medicine Cabinet</h2>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
            {cabinet.length} saved strip(s). Rechecks automatically when alerts update.
          </p>
        </Link>

        <Link to="/alerts" className="card card-hover stack-sm" style={{ borderTop: '3px solid var(--orange)' }}>
          <div className="row-between">
            <span
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--orange-soft)',
                color: 'var(--orange-dark)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ShieldAlert size={22} aria-hidden="true" />
            </span>
            <ArrowRight size={18} style={{ color: 'var(--muted)' }} aria-hidden="true" />
          </div>
          <h2 style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>CDSCO Alerts</h2>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
            Browse {dataset.alerts.length} sample alerts, load Dec 2026 update, or import JSON/CSV.
          </p>
        </Link>

        <Link to="/chemist" className="card card-hover stack-sm" style={{ borderTop: '3px solid var(--lavender)' }}>
          <div className="row-between">
            <span
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--lavender-soft)',
                color: 'var(--lavender-dark)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Building2 size={22} aria-hidden="true" />
            </span>
            <ArrowRight size={18} style={{ color: 'var(--muted)' }} aria-hidden="true" />
          </div>
          <h2 style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>Chemist Mode</h2>
          <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
            Bulk-screen pharmacy stock CSV invoices and export Stock Review Reports.
          </p>
        </Link>
      </section>

      {/* Statistic Tiles */}
      <section aria-label="Monitoring summary" className="grid-auto-sm stagger-grid">
        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Alerts in dataset
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 4 }}>
            <CountUp value={dataset.alerts.length} />
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)', marginTop: 2 }}>
            {stats.nsqCount} NSQ · {stats.spuriousCount} Spurious
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Saved in cabinet
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 4 }}>
            <CountUp value={cabinet.length} />
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)', marginTop: 2 }}>
            Stored privately on device
          </div>
        </div>

        <div
          className="card"
          style={
            stats.flagged.length > 0
              ? { background: 'var(--alert-red-soft)', borderColor: 'var(--alert-red-border)' }
              : undefined
          }
        >
          <div
            style={{
              color: stats.flagged.length > 0 ? 'var(--alert-red-dark)' : 'var(--muted)',
              fontSize: 'var(--text-sm)',
              fontWeight: 600,
            }}
          >
            Flagged batches
          </div>
          <div
            style={{
              fontSize: '2rem',
              fontWeight: 800,
              fontFamily: 'var(--font-display)',
              color: stats.flagged.length > 0 ? 'var(--alert-red-dark)' : 'var(--text)',
              marginTop: 4,
            }}
          >
            <CountUp value={stats.flagged.length} />
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: stats.flagged.length > 0 ? 'var(--alert-red-dark)' : 'var(--muted)', marginTop: 2 }}>
            {stats.possible.length} possible match(es)
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Expiring / expired
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 4 }}>
            <CountUp value={stats.expiring.length} />
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)', marginTop: 2 }}>
            Within 90 days or past
          </div>
        </div>
      </section>

      {/* Main Split Grid: Recent Scans + Items Requiring Attention */}
      <div className="grid-2">
        <section className="card stack-md" aria-labelledby="recent-scans-heading">
          <div className="row-between">
            <h2 id="recent-scans-heading" style={{ fontSize: 'var(--text-h2)' }}>
              Recent scans
            </h2>
            <Link to="/cabinet" className="btn btn-ghost btn-sm">
              View all
              <ArrowRight size={16} />
            </Link>
          </div>

          {recentScans.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.75rem 1rem' }}>
              <div className="empty-state-icon">
                <ScanLine size={24} aria-hidden="true" />
              </div>
              <p>No medicines saved yet. Scan a strip or try a demo strip to see it here.</p>
              <Link to="/scan" className="btn btn-primary btn-sm">
                Start first scan
              </Link>
            </div>
          ) : (
            <div className="stack-sm">
              {recentScans.map((item) => {
                const isFlagged = item.matchResult.status === 'ALERT_FOUND';
                const isPossible = item.matchResult.status === 'POSSIBLE_MATCH';
                return (
                  <Link
                    key={item.id}
                    to="/cabinet"
                    className="row-between"
                    style={{
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border)',
                      color: 'inherit',
                      background: 'var(--surface-subtle)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="row-wrap">
                        <span className="font-mono" style={{ fontWeight: 700 }}>
                          {item.fields.batchNo}
                        </span>
                        {isFlagged ? (
                          <span className="badge badge-alert">
                            <AlertTriangle size={13} /> Flagged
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
                      </div>
                      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)', marginTop: 2 }}>
                        {item.fields.product || 'Unnamed medicine'}
                      </div>
                    </div>
                    <ArrowRight size={16} style={{ color: 'var(--muted)', flexShrink: 0 }} />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card stack-md" aria-labelledby="attention-heading">
          <div className="row-between">
            <h2 id="attention-heading" style={{ fontSize: 'var(--text-h2)' }}>
              Flagged &amp; attention items
            </h2>
            <Link to="/alerts" className="btn btn-ghost btn-sm">
              Alerts centre
            </Link>
          </div>

          {stats.flagged.length === 0 && stats.possible.length === 0 && stats.expiring.length === 0 ? (
            <div className="status-banner status-banner-info">
              <div className="row-wrap" style={{ fontWeight: 700 }}>
                <Info size={18} aria-hidden="true" />
                <span>No flagged or expiring items in your saved cabinet</span>
              </div>
              <p style={{ fontSize: 'var(--text-sm)' }}>
                {COPY.noMatchExact(dataset.snapshotDate)} Save your household strips to monitor them
                whenever alert updates are imported.
              </p>
            </div>
          ) : (
            <div className="stack-sm">
              {stats.flagged.map((item) => (
                <div key={item.id} className="status-banner status-banner-alert" style={{ padding: '0.85rem 1rem' }}>
                  <div className="row-between">
                    <span className="font-mono" style={{ fontWeight: 700 }}>{item.fields.batchNo}</span>
                    <span className="badge badge-alert">{item.matchResult.alert?.type ?? 'NSQ'}</span>
                  </div>
                  <div style={{ fontSize: 'var(--text-sm)' }}>
                    <strong>{item.fields.product}</strong> — {item.matchResult.headline}
                  </div>
                </div>
              ))}
              {stats.possible.map((item) => (
                <div key={item.id} className="status-banner status-banner-caution" style={{ padding: '0.85rem 1rem' }}>
                  <div className="row-between">
                    <span className="font-mono" style={{ fontWeight: 700 }}>{item.fields.batchNo}</span>
                    <span className="badge badge-caution">Verify</span>
                  </div>
                  <div style={{ fontSize: 'var(--text-sm)' }}>{COPY.possibleMatchBanner}</div>
                </div>
              ))}
              {stats.expiring.map((item) => {
                const exp = getExpiryInfo(item.fields.expDate);
                return (
                  <div key={`exp-${item.id}`} className="status-banner status-banner-caution" style={{ padding: '0.85rem 1rem' }}>
                    <div className="row-between">
                      <span className="row-wrap">
                        <Clock size={16} />
                        <strong>{item.fields.product || item.fields.batchNo}</strong>
                      </span>
                      <span className="badge badge-caution">{exp.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Notifications + Medicine Safety Guidance */}
      <div className="grid-2">
        <section className="card stack-md" aria-labelledby="notifications-heading">
          <div className="row-between">
            <h2 id="notifications-heading" className="row-wrap" style={{ fontSize: 'var(--text-h2)' }}>
              <Bell size={20} style={{ color: 'var(--primary)' }} aria-hidden="true" />
              Notifications
            </h2>
            {unreadNotes.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void markNotificationsRead()}>
                <CheckCircle2 size={16} /> Mark read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
              Dataset updates and retroactive recheck alerts will appear here.
            </p>
          ) : (
            <div className="stack-sm">
              {notifications.slice(0, 4).map((note) => (
                <div
                  key={note.id}
                  style={{
                    padding: '0.75rem 0.9rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    borderLeft: `4px solid ${note.kind === 'alert' ? 'var(--alert-red)' : 'var(--primary)'}`,
                    background: note.read ? 'var(--surface)' : 'var(--surface-subtle)',
                  }}
                >
                  <div className="row-between">
                    <strong style={{ fontSize: 'var(--text-sm)' }}>{note.title}</strong>
                    <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                      {formatShortDate(note.createdAt)}
                    </span>
                  </div>
                  <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 3 }}>
                    {note.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card stack-md" aria-labelledby="guidance-heading">
          <h2 id="guidance-heading" style={{ fontSize: 'var(--text-h2)' }}>
            Medicine safety guidance
          </h2>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
            <li>Always compare the batch number on the strip against the printed manufacturer and product name.</li>
            <li>Watch for look-alike OCR characters: <span className="font-mono">0/O, 1/I/L, 5/S, 8/B, 2/Z</span>.</li>
            <li>If a prescribed medicine is flagged, do not stop taking it without consulting a doctor or pharmacist.</li>
            <li>All records shown in this prototype carry the <strong>{COPY.demoBadge}</strong> label and are not official CDSCO notifications.</li>
          </ul>
          <SafetyNote compact />
        </section>
      </div>
    </div>
  );
};


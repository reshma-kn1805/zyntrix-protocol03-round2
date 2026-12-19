import React from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanLine,
  Package,
  ShieldAlert,
  Building2,
  Info,
  Wifi,
  WifiOff,
  FlaskConical,
  Lock,
  Home,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { COPY } from '../config/copy';

interface LayoutProps {
  children: React.ReactNode;
  datasetLabel: string;
  flaggedCount: number;
  isOnline: boolean;
  unreadNotifications: number;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/scan', label: 'Scan Medicine', shortLabel: 'Scan', icon: ScanLine },
  { to: '/cabinet', label: 'Medicine Cabinet', shortLabel: 'Cabinet', icon: Package },
  { to: '/alerts', label: 'CDSCO Alerts', shortLabel: 'Alerts', icon: ShieldAlert },
  { to: '/chemist', label: 'Chemist Mode', shortLabel: 'Chemist', icon: Building2 },
  { to: '/about', label: 'About & Safety', shortLabel: 'About', icon: Info },
];

export const Layout: React.FC<LayoutProps> = ({
  children,
  datasetLabel,
  flaggedCount,
  isOnline,
  unreadNotifications,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const isChemistRoute = location.pathname.startsWith('/chemist');

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-brand">
          <Link to="/" className="sidebar-brand-full" aria-label="BatchGuard Home">
            <BrandLogo light />
          </Link>
          <Link to="/" className="sidebar-brand-compact" aria-label="BatchGuard Home">
            <BrandLogo light compact />
          </Link>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            >
              <Icon size={20} aria-hidden="true" />
              <span className="sidebar-label">{label}</span>
              {to === '/cabinet' && flaggedCount > 0 && (
                <span className="sidebar-badge" aria-label={`${flaggedCount} flagged`}>
                  {flaggedCount}
                </span>
              )}
              {to === '/alerts' && unreadNotifications > 0 && flaggedCount === 0 && (
                <span className="sidebar-badge" aria-label={`${unreadNotifications} new`}>
                  {unreadNotifications}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer-card">
          <div className="row-wrap" style={{ color: '#FFFFFF', fontWeight: 600 }}>
            <Lock size={16} aria-hidden="true" style={{ color: '#22D3EE' }} />
            <span>Offline-ready</span>
          </div>
          <p>{COPY.privacyStatement}.</p>
        </div>
      </aside>

      <div className="main-column">
        {/* Permanent Snapshot Bar */}
        <header className="snapshot-bar" aria-label="Dataset snapshot">
          <div className="snapshot-bar-left">
            <span className="snapshot-title">
              <ShieldAlert size={16} aria-hidden="true" style={{ color: '#22D3EE' }} />
              {datasetLabel}
            </span>
            <span className="badge badge-demo">
              <FlaskConical size={14} aria-hidden="true" />
              {COPY.demoBadge}
            </span>
            <span className="snapshot-not-official">{COPY.notOfficialNote}</span>
          </div>
          <div className="snapshot-bar-right">
            <div
              role="group"
              aria-label="Switch workspace mode"
              className="mode-toggle-pill"
            >
              <button
                type="button"
                aria-pressed={!isChemistRoute}
                className={`mode-toggle-btn${!isChemistRoute ? ' active' : ''}`}
                onClick={() => {
                  if (isChemistRoute) navigate('/');
                }}
              >
                <Home size={14} aria-hidden="true" />
                Household
              </button>
              <button
                type="button"
                aria-pressed={isChemistRoute}
                className={`mode-toggle-btn${isChemistRoute ? ' active' : ''}`}
                onClick={() => {
                  if (!isChemistRoute) navigate('/chemist');
                }}
              >
                <Building2 size={14} aria-hidden="true" />
                Chemist
              </button>
            </div>
            <span className={`badge ${isOnline ? 'badge-online' : 'badge-offline'}`}>
              {isOnline ? <Wifi size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
              {isOnline ? 'Online' : 'Offline mode'}
            </span>
          </div>
        </header>

        {/* Mobile Brand Header */}
        <div className="mobile-topbar">
          <Link to="/" aria-label="BatchGuard Home">
            <BrandLogo light={false} />
          </Link>
          <Link to="/about" className="btn btn-ghost btn-icon" aria-label="About and Safety">
            <Info size={20} />
          </Link>
        </div>

        <main className="page-container">{children}</main>

        <footer className="app-footer">
          <div className="app-footer-inner">
            <div className="footer-safety">
              <Info size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: '#1F5FA8' }} />
              <span>{COPY.safetyDisclaimer}</span>
            </div>
            <div className="footer-meta">
              <span className="row-wrap">
                <span className="badge badge-demo-light">{COPY.demoBadge}</span>
                <span>{COPY.notOfficialNote}</span>
              </span>
              <span>
                <strong>BatchGuard</strong> · {COPY.privacyStatement} · Built by Zyntrix
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.slice(0, 5).map(({ to, shortLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `bottom-nav-link${isActive ? ' active' : ''}`}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{shortLabel}</span>
            {to === '/cabinet' && flaggedCount > 0 && (
              <span className="nav-count-dot" aria-label={`${flaggedCount} flagged`}>
                {flaggedCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};


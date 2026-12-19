import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { ToastHost } from './components/ToastHost';
import { JudgeTour } from './components/JudgeTour';
import { DashboardPage } from './pages/DashboardPage';
import { ScanPage } from './pages/ScanPage';
import { CabinetPage } from './pages/CabinetPage';
import { AlertsPage } from './pages/AlertsPage';
import { ChemistPage } from './pages/ChemistPage';
import { AboutPage } from './pages/AboutPage';

const AppShellRoutes: React.FC = () => {
  const { dataset, cabinet, isOnline, notifications } = useApp();
  const flaggedCount = cabinet.filter((i) => i.matchResult.status === 'ALERT_FOUND').length;
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <Layout
      datasetLabel={dataset.label}
      flaggedCount={flaggedCount}
      isOnline={isOnline}
      unreadNotifications={unreadNotifications}
    >
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/cabinet" element={<CabinetPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/chemist" element={<ChemistPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <JudgeTour />
      <ToastHost />
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AppProvider>
        <HashRouter>
          <AppShellRoutes />
        </HashRouter>
      </AppProvider>
    </ErrorBoundary>
  );
};

export default App;


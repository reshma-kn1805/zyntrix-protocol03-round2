import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[BatchGuard ErrorBoundary]', error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleGoHome = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.hash = '#/';
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main className="error-boundary-screen" role="alert">
          <div className="error-boundary-card">
            <div className="error-boundary-icon">
              <AlertTriangle size={28} />
            </div>
            <h1>Something went wrong</h1>
            <p>
              BatchGuard encountered an unexpected error. Your saved cabinet and loaded alert
              dataset remain safely stored on this device.
            </p>
            <div className="error-boundary-details font-mono">{this.state.errorMessage}</div>
            <div className="error-boundary-actions">
              <button type="button" className="btn btn-primary" onClick={this.handleReload}>
                <RotateCcw size={18} />
                Reload App
              </button>
              <button type="button" className="btn btn-secondary" onClick={this.handleGoHome}>
                <Home size={18} />
                Go to Dashboard
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}


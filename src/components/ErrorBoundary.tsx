import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, errorMessage: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Unexpected error' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CASHIER PRO ErrorBoundary:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-md w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h1 className="text-lg font-semibold">حدث خطأ غير متوقع / Unexpected Error</h1>
            <p className="text-sm text-[var(--text-secondary)] break-words">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-sm font-medium hover:bg-[var(--accent-violet-hover)] transition-colors"
            >
              إعادة تحميل التطبيق / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

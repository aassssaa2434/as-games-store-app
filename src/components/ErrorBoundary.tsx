import React, { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application Error:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-as-bg flex items-center justify-center px-6">
          <div className="max-w-md w-full rounded-2xl border border-as-border bg-as-card p-8">
            <h2 className="text-xl font-bold text-white mb-3">Something went wrong</h2>
            <p className="text-sm text-as-muted leading-relaxed mb-6">
              {this.state.message.startsWith('{')
                ? 'A database permission or connectivity issue interrupted this view. Please retry or sign in with Google.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-xl bg-as-accent text-white text-sm font-semibold hover:bg-as-accent-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

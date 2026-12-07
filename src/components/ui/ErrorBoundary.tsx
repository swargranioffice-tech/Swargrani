import React from 'react';
import { RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('SWARGRANI UI ErrorBoundary caught:', error, errorInfo);
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReturnHome = () => {
    this.setState({ hasError: false });
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // ignore history errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#FAF7F2] text-[#1F1718] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-white border border-[#E5DACB] shadow-sm p-8 text-center space-y-5">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#5A1424]/10 text-[#5A1424] flex items-center justify-center font-serif text-xl font-semibold">
              S
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-2xl font-semibold text-[#1F1718]">
                Something interrupted this view
              </h1>
              <p className="text-sm text-[#554749] leading-relaxed">
                We encountered an unexpected display issue. Your wholesale cart and account remain safe—please reload to continue browsing SWARGRANI.com.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-sm font-medium transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Page</span>
              </button>
              <button
                type="button"
                onClick={this.handleReturnHome}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#D8CBB8] hover:border-[#5A1424] text-[#1F1718] text-sm font-medium transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Back to Catalogue</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

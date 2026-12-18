import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
        };
        if (parsed.error) {
          friendly = `Cloud sync (${parsed.operationType || 'operation'}): ${parsed.error}`;
        }
      } catch {
        // Keep original message
      }

      return (
        <div className="flex min-h-screen min-h-dvh w-full max-w-none items-center justify-center bg-[#0B0E14] px-3 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-slate-100 md:mx-auto md:max-w-md md:px-4">
          <div className="w-full rounded-xl border border-rose-500/30 bg-[#121722] p-5 space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h2 className="font-display text-lg font-semibold">
                Workspace Recovery
              </h2>
            </div>
            <p className="text-sm text-slate-300 break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

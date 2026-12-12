import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('24x7 HIGH ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error && parsed.operationType) {
          friendly = `Database access (${parsed.operationType} on ${parsed.path || 'resource'}): ${parsed.error}`;
        }
      } catch {
        // plain string message
      }

      return (
        <div className="min-h-screen bg-[#09090C] text-[#F4F2EE] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#121218] border border-white/10 rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#D4AF37]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-2xl font-semibold">Application Recovery</h2>
            </div>
            <p className="text-sm text-neutral-300 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#09090C] text-sm font-semibold hover:bg-[#E2C25B] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload 24×7 HIGH
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

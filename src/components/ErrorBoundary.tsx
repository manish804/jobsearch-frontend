import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Error caught by boundary:', error, errorInfo);

        // Log to backend (optional)
        fetch('/api/errors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: error.message,
                stack: error.stack,
                componentStack: errorInfo.componentStack,
            }),
        }).catch(() => { });
    }

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className="min-h-screen flex items-center justify-center">
                    <div className="max-w-md w-full rounded-3xl border border-white/70 bg-white/80 p-8 text-center shadow-[0_30px_80px_rgba(15,23,42,0.14)]">
                        <div className="text-4xl font-bold text-rose-500">!</div>
                        <h2 className="mt-3 font-display text-xl font-semibold text-slate-900">
                            Something went wrong
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            Please refresh the page and try again.
                        </p>
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
                        >
                            Refresh Page
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

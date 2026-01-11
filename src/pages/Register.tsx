import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function Register() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { register } = useAuth();
    const navigate = useNavigate();

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError('');

        const trimmedName = name.trim();
        if (!trimmedName || trimmedName.length > 128) {
            setError('Name must be between 1 and 128 characters');
            return;
        }

        setIsLoading(true);

        try {
            await register(email.trim(), password, trimmedName);
            navigate('/', { replace: true });
        } catch (err: unknown) {
            const errorMessage = err instanceof Error ? err.message : 'Registration failed. Please try again.';
            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="min-h-screen lg:grid lg:grid-cols-[1.1fr_0.9fr]">
            <section className="hidden lg:flex">
                <div className="fade-in m-6 flex w-full flex-col justify-between rounded-[32px] border border-white/70 bg-gradient-to-br from-emerald-100 via-white to-amber-100 p-12 shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
                    <div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-lg font-bold text-white shadow-sm">
                            JA
                        </div>
                        <p className="mt-6 text-xs uppercase tracking-[0.3em] text-slate-500">
                            Launch your search
                        </p>
                        <h1 className="font-display mt-3 text-4xl font-semibold text-slate-900">
                            Build your job pipeline in minutes.
                        </h1>
                        <p className="mt-4 text-sm text-slate-600">
                            Upload multiple resumes, connect job URLs, and automate repetitive steps without losing
                            visibility.
                        </p>
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-2xl border border-white/70 bg-white/70 p-4 shadow-sm">
                            <p className="text-sm font-semibold text-slate-900">One dashboard, every application</p>
                            <p className="mt-1 text-xs text-slate-500">
                                Keep progress and artifacts organized per role.
                            </p>
                        </div>
                        <div className="rounded-2xl border border-white/70 bg-white/70 p-4 shadow-sm">
                            <p className="text-sm font-semibold text-slate-900">AI fit summaries</p>
                            <p className="mt-1 text-xs text-slate-500">
                                See match scores and talking points before you apply.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <section className="flex items-center justify-center px-6 py-12">
                <div className="fade-in-delayed w-full max-w-md rounded-3xl border border-white/70 bg-white/80 p-8 shadow-[0_30px_80px_rgba(15,23,42,0.14)]">
                    <div className="mb-6">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Get started</p>
                        <h2 className="font-display mt-2 text-3xl font-semibold text-slate-900">
                            Create your account
                        </h2>
                        <p className="mt-2 text-sm text-slate-500">
                            Set up your profile and begin tracking applications.
                        </p>
                    </div>

                    <form className="space-y-5" onSubmit={handleSubmit}>
                        {error && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                {error}
                            </div>
                        )}
                        <div className="space-y-2">
                            <label htmlFor="name" className="text-sm font-medium text-slate-700">
                                Full name
                            </label>
                            <input
                                id="name"
                                type="text"
                                required
                                autoComplete="name"
                                maxLength={128}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200"
                                placeholder="John Doe"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm font-medium text-slate-700">
                                Email address
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="password" className="text-sm font-medium text-slate-700">
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                required
                                minLength={8}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-emerald-300"
                        >
                            {isLoading ? 'Creating account...' : 'Create account'}
                        </button>
                        <p className="text-center text-sm text-slate-500">
                            Already have an account?{' '}
                            <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-600">
                                Sign in
                            </Link>
                        </p>
                    </form>
                </div>
            </section>
        </div>
    );
}

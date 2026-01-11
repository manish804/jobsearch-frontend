import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { JobSubmissionForm } from '../components/JobSubmissionForm';
import { ResumeUploader } from '../components/ResumeUploader';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface Application {
    id: string;
    status: string;
    createdAt: string;
    jobPosting?: {
        url: string;
        scrapedData?: {
            title?: string;
            company?: string;
        };
    };
}

interface StatusCount {
    status: string;
    count: number;
}

interface ResumeSummary {
    id: string;
    filename: string;
    fileSize: number;
    isDefault: boolean;
    createdAt: string;
}

const statusColors: Record<string, string> = {
    QUEUED: 'bg-slate-100 text-slate-700',
    SCRAPING: 'bg-sky-100 text-sky-700',
    ANALYZING: 'bg-violet-100 text-violet-700',
    APPLYING: 'bg-amber-100 text-amber-700',
    APPLIED: 'bg-emerald-100 text-emerald-700',
    APPLICATION_FAILED: 'bg-rose-100 text-rose-700',
    MANUAL_REQUIRED: 'bg-orange-100 text-orange-700',
};

const statusOptions = [
    'ALL',
    'QUEUED',
    'SCRAPING',
    'ANALYZING',
    'APPLYING',
    'APPLIED',
    'APPLICATION_FAILED',
    'MANUAL_REQUIRED',
];

function formatStatus(status: string): string {
    return status
        .toLowerCase()
        .split('_')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / Math.pow(1024, index);
    return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function Dashboard() {
    const { user, logout, getSessionToken } = useAuth();
    const [applications, setApplications] = useState<Application[]>([]);
    const [summary, setSummary] = useState<StatusCount[]>([]);
    const [resumes, setResumes] = useState<ResumeSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isResumesLoading, setIsResumesLoading] = useState(true);
    const [resumeError, setResumeError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    useEffect(() => {
        fetchData();
        fetchResumes();
    }, []);

    async function fetchData(filters: { search?: string; status?: string } = {}) {
        setIsLoading(true);
        const token = await getSessionToken();
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

        const params = new URLSearchParams();
        if (filters.search) params.set('search', filters.search);
        if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);

        const applicationsUrl = params.toString()
            ? `${API_URL}/api/applications?${params.toString()}`
            : `${API_URL}/api/applications`;

        try {
            const [appsRes, summaryRes] = await Promise.all([
                fetch(applicationsUrl, { headers }),
                fetch(`${API_URL}/api/applications/summary`, { headers }),
            ]);

            if (appsRes.ok) setApplications(await appsRes.json());
            if (summaryRes.ok) setSummary(await summaryRes.json());
        } catch (error) {
            console.error('Failed to fetch data:', error);
        } finally {
            setIsLoading(false);
        }
    }

    async function fetchResumes() {
        setIsResumesLoading(true);
        setResumeError(null);
        const token = await getSessionToken();
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

        try {
            const response = await fetch(`${API_URL}/api/resumes`, { headers });
            if (!response.ok) {
                throw new Error('Failed to load resumes');
            }
            setResumes(await response.json());
        } catch (error) {
            console.error('Failed to fetch resumes:', error);
            setResumeError('Unable to load resumes right now.');
        } finally {
            setIsResumesLoading(false);
        }
    }

    async function handleSetDefault(resumeId: string) {
        const token = await getSessionToken();
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

        await fetch(`${API_URL}/api/resumes/${resumeId}/default`, {
            method: 'PATCH',
            headers,
        });
        await fetchResumes();
    }

    async function handleDeleteResume(resumeId: string) {
        if (!window.confirm('Delete this resume? This cannot be undone.')) return;

        const token = await getSessionToken();
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

        await fetch(`${API_URL}/api/resumes/${resumeId}`, {
            method: 'DELETE',
            headers,
        });
        await fetchResumes();
    }

    const totalCount = summary.reduce((acc, s) => acc + s.count, 0);
    const appliedCount = summary.find((s) => s.status === 'APPLIED')?.count || 0;
    const inProgressCount = summary
        .filter((s) => ['QUEUED', 'SCRAPING', 'ANALYZING', 'APPLYING'].includes(s.status))
        .reduce((acc, s) => acc + s.count, 0);
    const latestApplication = applications[0];

    const hasResumes = resumes.length > 0;

    return (
        <div className="min-h-screen">
            <nav className="sticky top-0 z-20 border-b border-white/60 bg-white/70 backdrop-blur">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-2xl bg-emerald-500 text-center text-lg font-bold text-white shadow-sm">
                            JA
                        </div>
                        <div>
                            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Dashboard</p>
                            <h1 className="font-display text-lg font-semibold text-slate-900">
                                Job Application Agent
                            </h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="hidden text-sm font-medium text-slate-600 sm:inline">
                            {user?.name}
                        </span>
                        <button
                            onClick={logout}
                            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 transition hover:border-slate-300 hover:text-slate-800"
                        >
                            Sign out
                        </button>
                    </div>
                </div>
            </nav>

            <main className="fade-in mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
                <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Total</p>
                        <p className="mt-3 text-3xl font-semibold text-slate-900">{totalCount}</p>
                        <p className="mt-2 text-sm text-slate-500">Applications tracked</p>
                        <div className="mt-4">
                            {latestApplication ? (
                                <Link
                                    to={`/applications/${latestApplication.id}`}
                                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-600"
                                >
                                    View latest
                                </Link>
                            ) : (
                                <span className="text-xs text-slate-400">No recent applications</span>
                            )}
                        </div>
                    </div>
                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">In flight</p>
                        <p className="mt-3 text-3xl font-semibold text-amber-600">{inProgressCount}</p>
                        <p className="mt-2 text-sm text-slate-500">Queued to applying</p>
                    </div>
                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Applied</p>
                        <p className="mt-3 text-3xl font-semibold text-emerald-600">{appliedCount}</p>
                        <p className="mt-2 text-sm text-slate-500">Completed submissions</p>
                    </div>
                </section>

                <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-1">
                        <JobSubmissionForm
                            resumes={resumes}
                            onSubmitSuccess={(_application) => {
                                void fetchData({
                                    search: searchQuery.trim() || undefined,
                                    status: statusFilter,
                                });
                            }}
                        />

                        <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-display text-lg font-semibold text-slate-900">Resumes</h3>
                                    <p className="text-sm text-slate-500">
                                        Manage the resumes linked to your applications.
                                    </p>
                                </div>
                            </div>

                            <div className="mt-4">
                                <ResumeUploader onUploadComplete={(_resume) => void fetchResumes()} />
                            </div>

                            <div className="mt-6 space-y-3">
                                {isResumesLoading && (
                                    <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                                        Loading resumes...
                                    </div>
                                )}

                                {!isResumesLoading && resumeError && (
                                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                        {resumeError}
                                    </div>
                                )}

                                {!isResumesLoading && !resumes.length && !resumeError && (
                                    <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                                        Upload a resume to start applying.
                                    </div>
                                )}

                                {resumes.map((resume) => (
                                    <div
                                        key={resume.id}
                                        className="flex flex-col gap-3 rounded-xl border border-slate-200/70 bg-white/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div>
                                            <p className="text-sm font-semibold text-slate-900">{resume.filename}</p>
                                            <p className="text-xs text-slate-500">
                                                {formatFileSize(resume.fileSize)} - {formatDate(resume.createdAt)}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {resume.isDefault ? (
                                                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                                                    Default
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => handleSetDefault(resume.id)}
                                                    className="rounded-full border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:border-emerald-300"
                                                >
                                                    Make default
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleDeleteResume(resume.id)}
                                                className="rounded-full border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-600 transition hover:border-rose-300"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-2">
                        <div className="rounded-2xl border border-white/60 bg-white/80 shadow-[0_20px_60px_rgba(15,23,42,0.1)]">
                            <div className="border-b border-slate-100 px-6 py-5">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                    <div>
                                        <h2 className="font-display text-lg font-semibold text-slate-900">
                                            Applications
                                        </h2>
                                        <p className="text-sm text-slate-500">
                                            Track every status change in one place.
                                        </p>
                                    </div>
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                        <input
                                            type="search"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Search by role, company, or URL"
                                            className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 sm:w-64"
                                        />
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => setStatusFilter(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200 sm:w-52"
                                        >
                                            {statusOptions.map((status) => (
                                                <option key={status} value={status}>
                                                    {formatStatus(status)}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            onClick={() =>
                                                fetchData({
                                                    search: searchQuery.trim() || undefined,
                                                    status: statusFilter,
                                                })
                                            }
                                            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
                                        >
                                            Apply
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {isLoading ? (
                                <div className="px-6 py-10 text-center text-sm text-slate-500">
                                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-b-2 border-emerald-600"></div>
                                    <p className="mt-4">Loading applications...</p>
                                </div>
                            ) : !applications.length ? (
                                <div className="px-6 py-12 text-center text-sm text-slate-500">
                                    {hasResumes
                                        ? 'No applications yet. Submit a job URL to get started.'
                                        : 'Upload a resume to start submitting applications.'}
                                </div>
                            ) : (
                                <ul className="divide-y divide-slate-100">
                                    {applications.map((app) => (
                                        <li
                                            key={app.id}
                                            className="px-6 py-5 transition hover:bg-white/60"
                                        >
                                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">
                                                        {app.jobPosting?.scrapedData?.title || 'Processing...'}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {app.jobPosting?.scrapedData?.company ||
                                                            app.jobPosting?.url}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                                    <span>{formatDate(app.createdAt)}</span>
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[app.status] || 'bg-slate-100 text-slate-700'
                                                            }`}
                                                    >
                                                        {formatStatus(app.status)}
                                                    </span>
                                                    <Link
                                                        to={`/applications/${app.id}`}
                                                        className="rounded-full border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:border-emerald-300"
                                                    >
                                                        View details
                                                    </Link>
                                                </div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}

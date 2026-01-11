import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';

interface ApplicationDetail {
    id: string;
    status: string;
    createdAt: string;
    updatedAt: string;
    autoApply: boolean;
    resumeId: string;
    jobPostingId: string;
    jobPosting?: JobPostingDetail;
}

interface JobPostingDetail {
    url: string;
    scrapedData?: {
        title?: string;
        company?: string;
        location?: string;
        salary?: string;
        description?: string;
        requirements?: string[];
    };
    analysis?: JobAnalysis;
}

interface JobAnalysis {
    matchScore?: number;
    keyQualifications?: string[];
    gaps?: string[];
    suggestedTalkingPoints?: string[];
    summary?: string;
}

interface TimelineEntry {
    status: string;
    timestamp: string;
}

interface Artifact {
    id: string;
    automationRunId: string;
    type: string;
    cloudinaryUrl: string;
    description: string;
    capturedAt: string;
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

function formatStatus(value: string): string {
    return value
        .toLowerCase()
        .split('_')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDateTime(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatList(value?: string[]): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => typeof item === 'string' && item.trim().length > 0);
}

export function ApplicationDetails() {
    const { id } = useParams();
    const { getSessionToken } = useAuth();
    const [application, setApplication] = useState<ApplicationDetail | null>(null);
    const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
    const [artifacts, setArtifacts] = useState<Artifact[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [preview, setPreview] = useState<{
        type: 'image' | 'text';
        title: string;
        content?: string;
        url?: string;
    } | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);

    useEffect(() => {
        if (!id) return;
        void fetchDetails(id);
    }, [id]);

    async function fetchDetails(applicationId: string) {
        setIsLoading(true);
        setError(null);
        try {
            const token = await getSessionToken();
            const [app, timelineData, artifactData] = await Promise.all([
                apiRequest<ApplicationDetail>(`/api/applications/${applicationId}`, { token: token || undefined }),
                apiRequest<TimelineEntry[]>(`/api/applications/${applicationId}/timeline`, { token: token || undefined }),
                apiRequest<Artifact[]>(`/api/applications/${applicationId}/artifacts`, { token: token || undefined }),
            ]);
            setApplication(app);
            setTimeline(timelineData);
            setArtifacts(artifactData);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load application');
        } finally {
            setIsLoading(false);
        }
    }

    async function handleDownload(artifactId: string) {
        try {
            const token = await getSessionToken();
            const data = await apiRequest<{ url: string }>(`/api/artifacts/${artifactId}/download`, {
                token: token || undefined,
            });
            if (data?.url) {
                window.open(data.url, '_blank', 'noopener,noreferrer');
            }
        } catch (err) {
            console.error('Failed to fetch artifact download URL', err);
        }
    }

    function closePreview() {
        setPreview(null);
        setPreviewError(null);
        setPreviewLoading(false);
    }

    async function handlePreview(artifact: Artifact) {
        setPreviewError(null);

        if (artifact.type !== 'FORM_DATA') {
            setPreview({
                type: 'image',
                title: artifact.description || formatStatus(artifact.type),
                url: artifact.cloudinaryUrl,
            });
            return;
        }

        setPreview({
            type: 'text',
            title: artifact.description || 'Form data',
            content: '',
        });
        setPreviewLoading(true);

        try {
            const token = await getSessionToken();
            const data = await apiRequest<{ url: string }>(`/api/artifacts/${artifact.id}/download`, {
                token: token || undefined,
            });
            if (!data?.url) {
                throw new Error('Missing artifact URL');
            }
            const response = await fetch(data.url);
            if (!response.ok) {
                throw new Error('Unable to load artifact content');
            }
            const text = await response.text();
            setPreview({
                type: 'text',
                title: artifact.description || 'Form data',
                content: text,
            });
        } catch (err) {
            setPreviewError(err instanceof Error ? err.message : 'Unable to load preview');
        } finally {
            setPreviewLoading(false);
        }
    }

    const analysis = application?.jobPosting?.analysis;
    const scraped = application?.jobPosting?.scrapedData;
    const analysisLists = useMemo(
        () => ({
            qualifications: formatList(analysis?.keyQualifications),
            gaps: formatList(analysis?.gaps),
            talkingPoints: formatList(analysis?.suggestedTalkingPoints),
        }),
        [analysis]
    );

    const imageArtifacts = artifacts.filter(
        (artifact) => artifact.type !== 'FORM_DATA' && artifact.cloudinaryUrl
    );
    const fileArtifacts = artifacts.filter((artifact) => artifact.type === 'FORM_DATA');
    const noteArtifacts = artifacts.filter(
        (artifact) => !artifact.cloudinaryUrl && artifact.type !== 'FORM_DATA'
    );

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-emerald-600"></div>
            </div>
        );
    }

    if (error || !application) {
        return (
            <div className="min-h-screen">
                <div className="mx-auto max-w-5xl px-6 py-12">
                    <Link to="/" className="text-sm font-semibold text-emerald-700 hover:text-emerald-600">
                        Back to dashboard
                    </Link>
                    <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-5 text-sm text-rose-700">
                        {error || 'Unable to load application details.'}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen">
            <header className="border-b border-white/70 bg-white/70 backdrop-blur">
                <div className="mx-auto max-w-5xl px-6 py-6">
                    <Link to="/" className="text-sm font-semibold text-emerald-700 hover:text-emerald-600">
                        Back to dashboard
                    </Link>
                    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Application</p>
                            <h1 className="font-display mt-2 text-2xl font-semibold text-slate-900">
                                {scraped?.title || 'Processing job details'}
                            </h1>
                            <p className="text-sm text-slate-500">
                                {scraped?.company || application.jobPosting?.url || 'Job URL unavailable'}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                            {application.jobPosting?.url && (
                                <a
                                    href={application.jobPosting.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300"
                                >
                                    Open posting
                                </a>
                            )}
                            <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-500">
                                Created {formatDate(application.createdAt)}
                            </span>
                            <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[application.status] || 'bg-slate-100 text-slate-700'
                                    }`}
                            >
                                {formatStatus(application.status)}
                            </span>
                        </div>
                    </div>
                </div>
            </header>

            <main className="fade-in mx-auto max-w-5xl space-y-8 px-6 py-8">
                <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)]">
                        <h2 className="font-display text-lg font-semibold text-slate-900">Job overview</h2>
                        <div className="mt-4 space-y-3 text-sm text-slate-600">
                            <div className="flex flex-wrap gap-3">
                                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                    {scraped?.location || 'Location unknown'}
                                </span>
                                {scraped?.salary && (
                                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                        {scraped.salary}
                                    </span>
                                )}
                                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                    Auto-apply {application.autoApply ? 'enabled' : 'off'}
                                </span>
                            </div>
                            <p className="leading-relaxed">
                                {scraped?.description
                                    ? `${scraped.description.slice(0, 420)}${scraped.description.length > 420 ? '...' : ''}`
                                    : 'We will add a summary once the scrape completes.'}
                            </p>
                        </div>

                        {formatList(scraped?.requirements).length > 0 && (
                            <div className="mt-5">
                                <h3 className="text-sm font-semibold text-slate-900">Key requirements</h3>
                                <ul className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                                    {formatList(scraped?.requirements).map((req) => (
                                        <li key={req} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                                            {req}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)]">
                        <h2 className="font-display text-lg font-semibold text-slate-900">Status timeline</h2>
                        {timeline.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">
                                Timeline entries will appear as the application progresses.
                            </p>
                        ) : (
                            <div className="mt-4 space-y-4">
                                {timeline.map((entry, index) => (
                                    <div key={`${entry.status}-${entry.timestamp}-${index}`} className="flex gap-3">
                                        <div className="mt-1 h-2.5 w-2.5 rounded-full bg-emerald-500"></div>
                                        <div>
                                            <p className="text-sm font-semibold text-slate-900">
                                                {formatStatus(entry.status)}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {formatDateTime(entry.timestamp)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>

                <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)]">
                        <h2 className="font-display text-lg font-semibold text-slate-900">AI analysis</h2>
                        {!analysis ? (
                            <p className="mt-4 text-sm text-slate-500">
                                Analysis will show after the job is scraped and scored.
                            </p>
                        ) : (
                            <div className="mt-4 space-y-4 text-sm text-slate-600">
                                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                                    <div>
                                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Match score</p>
                                        <p className="text-lg font-semibold text-slate-900">
                                            {analysis.matchScore ?? 0}%
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                                        {analysis.matchScore && analysis.matchScore >= 70 ? 'Strong fit' : 'Review'}
                                    </span>
                                </div>
                                <p className="leading-relaxed text-slate-600">
                                    {analysis.summary || 'Analysis summary unavailable.'}
                                </p>

                                {analysisLists.qualifications.length > 0 && (
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Key qualifications</p>
                                        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                                            {analysisLists.qualifications.map((item) => (
                                                <li key={item} className="rounded-xl border border-slate-100 bg-white px-3 py-2">
                                                    {item}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {analysisLists.gaps.length > 0 && (
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Gaps to address</p>
                                        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                                            {analysisLists.gaps.map((item) => (
                                                <li key={item} className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-rose-700">
                                                    {item}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {analysisLists.talkingPoints.length > 0 && (
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Talking points</p>
                                        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                                            {analysisLists.talkingPoints.map((item) => (
                                                <li key={item} className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-emerald-700">
                                                    {item}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl border border-white/60 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.1)]">
                        <h2 className="font-display text-lg font-semibold text-slate-900">Artifacts</h2>
                        {artifacts.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">
                                Artifacts will appear after automation completes.
                            </p>
                        ) : (
                            <div className="mt-4 space-y-5">
                                {imageArtifacts.length > 0 && (
                                    <div>
                                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                                            Screenshots
                                        </p>
                                        <div className="mt-3 grid gap-4 sm:grid-cols-2">
                                            {imageArtifacts.map((artifact) => (
                                                <div
                                                    key={artifact.id}
                                                    className="group overflow-hidden rounded-2xl border border-slate-100 bg-white"
                                                >
                                                    <div className="relative h-40 overflow-hidden bg-slate-100">
                                                        <img
                                                            src={artifact.cloudinaryUrl}
                                                            alt={artifact.description}
                                                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                                            loading="lazy"
                                                        />
                                                    </div>
                                                    <div className="px-4 py-3">
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {formatStatus(artifact.type)}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {formatDateTime(artifact.capturedAt)}
                                                        </p>
                                                        <div className="mt-2 flex items-center gap-3">
                                                            <button
                                                                onClick={() => handlePreview(artifact)}
                                                                className="text-xs font-semibold text-emerald-700 hover:text-emerald-600"
                                                            >
                                                                Preview
                                                            </button>
                                                            <button
                                                                onClick={() => handleDownload(artifact.id)}
                                                                className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                                                            >
                                                                Open file
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {fileArtifacts.length > 0 && (
                                    <div>
                                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                                            Reports
                                        </p>
                                        <div className="mt-3 space-y-3">
                                            {fileArtifacts.map((artifact) => (
                                                <div
                                                    key={artifact.id}
                                                    className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                                                >
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {formatStatus(artifact.type)}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {artifact.description || 'Form data export'}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => handlePreview(artifact)}
                                                            className="rounded-full border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700 hover:border-emerald-300"
                                                        >
                                                            Preview
                                                        </button>
                                                        <button
                                                            onClick={() => handleDownload(artifact.id)}
                                                            className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:border-slate-300"
                                                        >
                                                            Download
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {noteArtifacts.length > 0 && (
                                    <div>
                                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                                            Notes
                                        </p>
                                        <div className="mt-3 space-y-3">
                                            {noteArtifacts.map((artifact) => (
                                                <div
                                                    key={artifact.id}
                                                    className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700"
                                                >
                                                    <p className="font-semibold">{formatStatus(artifact.type)}</p>
                                                    <p className="text-xs">{artifact.description}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </section>
            </main>

            {preview && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-6"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closePreview();
                        }
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        className="w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(15,23,42,0.2)]"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-semibold text-slate-900">{preview.title}</h3>
                            <button
                                onClick={closePreview}
                                className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:border-slate-300"
                            >
                                Close
                            </button>
                        </div>
                        <div className="max-h-[70vh] overflow-auto p-6">
                            {previewError && (
                                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                    {previewError}
                                </div>
                            )}
                            {previewLoading && (
                                <div className="flex items-center gap-2 text-sm text-slate-500">
                                    <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-emerald-600"></div>
                                    Loading preview...
                                </div>
                            )}
                            {!previewLoading && preview.type === 'image' && preview.url && (
                                <img
                                    src={preview.url}
                                    alt={preview.title}
                                    className="h-auto w-full rounded-2xl border border-slate-100"
                                />
                            )}
                            {!previewLoading && preview.type === 'text' && (
                                <pre className="whitespace-pre-wrap rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-700">
                                    {preview.content || 'No preview content available.'}
                                </pre>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

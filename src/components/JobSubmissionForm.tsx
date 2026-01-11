import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';

interface JobSubmissionFormProps {
    resumes: ResumeOption[];
    onSubmitSuccess?: (application: { id: string }) => void;
}

interface ResumeOption {
    id: string;
    filename: string;
    fileSize: number;
    isDefault: boolean;
    createdAt: string;
}

export function JobSubmissionForm({ resumes, onSubmitSuccess }: JobSubmissionFormProps) {
    const [url, setUrl] = useState('');
    const [autoApply, setAutoApply] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedResumeId, setSelectedResumeId] = useState<string>('');
    const { getSessionToken } = useAuth();

    const defaultResumeId = useMemo(() => {
        const defaultResume = resumes.find((resume) => resume.isDefault);
        return defaultResume?.id || resumes[0]?.id || '';
    }, [resumes]);

    useEffect(() => {
        if (!resumes.length) {
            setSelectedResumeId('');
            return;
        }

        if (!selectedResumeId || !resumes.some((resume) => resume.id === selectedResumeId)) {
            setSelectedResumeId(defaultResumeId);
        }
    }, [defaultResumeId, resumes, selectedResumeId]);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        setIsSubmitting(true);

        try {
            if (!selectedResumeId) {
                throw new Error('Please upload and select a resume first.');
            }

            const token = await getSessionToken();
            const application = await apiRequest<{ id: string }>(`/api/applications`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    jobUrl: url.trim(),
                    resumeId: selectedResumeId,
                    autoApply,
                }),
                token: token || undefined,
            });

            setUrl('');
            setAutoApply(false);
            onSubmitSuccess?.(application);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to submit job');
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-white/70 bg-white/80 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.12)] backdrop-blur"
        >
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">Submit a job</h3>
                    <p className="text-sm text-slate-500">
                        Queue a role and connect it to the right resume.
                    </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Auto-ready
                </span>
            </div>

            {error && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            <div className="mt-6 space-y-4">
                <div className="space-y-2">
                    <label htmlFor="jobUrl" className="text-sm font-medium text-slate-700">
                        Job URL
                    </label>
                    <input
                        id="jobUrl"
                        type="url"
                        required
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com/jobs/software-engineer"
                        className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200"
                    />
                </div>

                <div className="space-y-2">
                    <label htmlFor="resumeSelect" className="text-sm font-medium text-slate-700">
                        Resume
                    </label>
                    <select
                        id="resumeSelect"
                        value={selectedResumeId}
                        onChange={(e) => setSelectedResumeId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200"
                    >
                        {!resumes.length && <option value="">Upload a resume to continue</option>}
                        {resumes.map((resume) => (
                            <option key={resume.id} value={resume.id}>
                                {resume.filename}
                                {resume.isDefault ? ' (default)' : ''}
                            </option>
                        ))}
                    </select>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-700">
                    <span className="font-medium text-slate-800">Auto-apply when ready</span>
                    <input
                        id="autoApply"
                        type="checkbox"
                        checked={autoApply}
                        onChange={(e) => setAutoApply(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                </label>
                <p className="text-xs text-slate-500">
                    When enabled, the browser agent will attempt to submit the form and capture confirmation artifacts.
                </p>

                <button
                    type="submit"
                    disabled={isSubmitting || !selectedResumeId}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-emerald-300"
                >
                    {isSubmitting ? 'Submitting...' : 'Submit Job'}
                </button>
            </div>
        </form>
    );
}

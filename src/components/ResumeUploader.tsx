import { useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const MAX_FILE_SIZE = 10 * 1024 * 1024;

interface Resume {
    id: string;
    filename: string;
    fileSize: number;
    isDefault: boolean;
    createdAt: string;
}

interface ResumeUploaderProps {
    onUploadComplete?: (resume: Resume) => void;
}

export function ResumeUploader({ onUploadComplete }: ResumeUploaderProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { getSessionToken } = useAuth();

    const acceptedTypes = '.pdf,.doc,.docx';

    async function handleUpload(file: File) {
        setError(null);

        if (file.size > MAX_FILE_SIZE) {
            setError('File size exceeds the 10MB limit.');
            return;
        }

        setIsUploading(true);

        try {
            const formData = new FormData();
            formData.append('file', file);

            const token = await getSessionToken();
            const response = await fetch(`${API_URL}/api/resumes`, {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: formData,
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.message || 'Upload failed');
            }

            const resume = await response.json();
            onUploadComplete?.(resume);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
        } finally {
            setIsUploading(false);
        }
    }

    function handleDrop(e: React.DragEvent) {
        e.preventDefault();
        setIsDragging(false);

        const file = e.dataTransfer.files[0];
        if (file) handleUpload(file);
    }

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (file) handleUpload(file);
    }

    return (
        <div
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${isDragging ? 'border-emerald-400 bg-emerald-50/70' : 'border-slate-200 bg-white/70'
                }`}
            onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept={acceptedTypes}
                onChange={handleFileSelect}
                className="hidden"
            />

            {isUploading ? (
                <div className="flex items-center justify-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-emerald-600"></div>
                    <span className="ml-2 text-sm text-slate-600">Uploading...</span>
                </div>
            ) : (
                <>
                    <p className="mb-2 text-sm text-slate-600">
                        Drag and drop your resume here, or{' '}
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="font-semibold text-emerald-700 hover:text-emerald-600"
                        >
                            browse
                        </button>
                    </p>
                    <p className="text-xs text-slate-400">PDF, DOC, DOCX up to 10MB</p>
                </>
            )}

            {error && (
                <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
            )}
        </div>
    );
}

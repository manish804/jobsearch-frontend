function parseUrlList(value?: string): string[] {
    if (!value) return [];
    return value
        .split('||')
        .flatMap((part) => part.split(','))
        .map((part) => part.trim())
        .filter(Boolean);
}

function isLocalHost(hostname: string): boolean {
    return hostname === 'localhost' || hostname === '127.0.0.1';
}

function isLocalUrl(value: string): boolean {
    try {
        return isLocalHost(new URL(value).hostname);
    } catch {
        return value.includes('localhost') || value.includes('127.0.0.1');
    }
}

function resolveApiUrl(): string {
    const urls = parseUrlList(import.meta.env.VITE_API_URL);
    if (urls.length === 0) return 'http://localhost:3000';

    if (typeof window === 'undefined') {
        return urls[0];
    }

    const runningLocal = isLocalHost(window.location.hostname);
    const localUrl = urls.find(isLocalUrl);
    const remoteUrl = urls.find((url) => !isLocalUrl(url));

    if (runningLocal && localUrl) return localUrl;
    if (!runningLocal && remoteUrl) return remoteUrl;
    return urls[0];
}

export const API_URL = resolveApiUrl();

export async function apiRequest<T>(
    endpoint: string,
    options: RequestInit & { token?: string } = {}
): Promise<T> {
    const { token, ...fetchOptions } = options;

    const headers: HeadersInit = {
        ...fetchOptions.headers,
    };

    if (token) {
        (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...fetchOptions,
        headers,
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Request failed' }));
        throw new Error(error.message || 'Request failed');
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return response.json();
}

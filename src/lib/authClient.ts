import { AUTH_HEADER } from './auth';

export const AUTH_STORAGE_KEY = 'bot-auth-token';
export const AUTH_EXPIRED_EVENT = 'bot-auth-expired';

/** sessionStorage: bertahan saat refresh, hilang otomatis saat tab ditutup. */
export function readToken(): string | null {
    try {
        return sessionStorage.getItem(AUTH_STORAGE_KEY);
    } catch {
        return null;
    }
}

export function writeToken(token: string): void {
    try {
        sessionStorage.setItem(AUTH_STORAGE_KEY, token);
    } catch {
        // Penyimpanan ditolak browser: login berlaku sampai halaman dimuat ulang.
    }
}

export function clearToken(): void {
    try {
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
        // Tidak ada yang perlu dihapus.
    }
}

let installed = false;

/** Membungkus fetch: setiap permintaan ke /api/* (kecuali /api/auth) membawa token, dan 401 mengunci ulang halaman. */
export function installFetchAuth(): void {
    if (installed || typeof window === 'undefined') return;
    installed = true;
    const original = window.fetch.bind(window);

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const path = url.startsWith(window.location.origin) ? url.slice(window.location.origin.length) : url;
        if (!path.startsWith('/api/') || path.startsWith('/api/auth')) return original(input, init);

        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        const token = readToken();
        if (token) headers.set(AUTH_HEADER, token);

        const response = await original(input, { ...init, headers });
        if (response.status === 401) {
            clearToken();
            window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        }
        return response;
    };
}

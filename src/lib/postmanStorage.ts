export const POSTMAN_PATH_KEY = 'bot.postmanPath';

export function readPostmanPath(): string | null {
    try {
        return window.localStorage.getItem(POSTMAN_PATH_KEY);
    } catch {
        return null;
    }
}

export function savePostmanPath(relPath: string): void {
    try {
        window.localStorage.setItem(POSTMAN_PATH_KEY, relPath);
        // Event 'storage' hanya muncul di tab lain, jadi picu manual untuk tab ini.
        window.dispatchEvent(new Event('storage'));
    } catch {
        // localStorage tidak tersedia: halaman Postman tetap bisa dipakai setelah apply ulang.
    }
}

export function subscribePostmanPath(onChange: () => void): () => void {
    window.addEventListener('storage', onChange);
    return () => window.removeEventListener('storage', onChange);
}
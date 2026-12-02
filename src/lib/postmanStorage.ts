export const POSTMAN_PATH_KEY = 'bot.postmanPath';
const MAIN_TAB_ID = 'p-main';

const keyFor = (tabId: string): string => `${POSTMAN_PATH_KEY}.${tabId}`;

export function readPostmanPath(tabId: string): string | null {
    if (!tabId) return null;
    try {
        const own = window.localStorage.getItem(keyFor(tabId));
        if (own !== null) return own;
        // Path lama (satu untuk semua project) hanya diwariskan ke tab utama.
        return tabId === MAIN_TAB_ID ? window.localStorage.getItem(POSTMAN_PATH_KEY) : null;
    } catch {
        return null;
    }
}

export function savePostmanPath(tabId: string, relPath: string): void {
    if (!tabId) return;
    try {
        window.localStorage.setItem(keyFor(tabId), relPath);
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

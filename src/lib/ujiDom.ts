// Khusus browser: menjalankan langkah uji langsung di halaman yang sedang terbuka (tanpa Playwright).
import type { BrowserStep } from './browserSteps';
import { sleep } from './ujiBot';

/** Langkah `buka` ditangani pelari (ujiRun.ts) karena butuh pindah halaman. */
export type DomStep = Exclude<BrowserStep, { kind: 'open' }>;

/** Atribut penanda panel uji; teksnya tidak ikut dihitung saat mencari teks di halaman. */
export const PANEL_ATTR = 'data-uji-panel';

export interface UjiProbe {
    /** Request /api/ (kecuali /api/uji-bot) sejak halaman ini dimuat, bentuk "METHOD /path". */
    apiRequests: string[];
    consoleErrors: string[];
    pending: () => number;
    dispose: () => void;
}

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const STEP_TIMEOUT_MS = 10000;
const REQUEST_TIMEOUT_MS = 5000;
const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const SKIPPED_INPUT_TYPES = new Set(['hidden', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'image']);
const CLICKABLE =
    'button, a, [role="button"], [role="tab"], [role="menuitem"], summary, label, input[type="button"], input[type="submit"]';

const norm = (text: string): string => text.replace(/\s+/g, ' ').trim().toLowerCase();

const describe = (value: unknown): string =>
    value instanceof Error ? value.message : typeof value === 'string' ? value : String(value);

/** Mencatat request API dan error console selama uji. Panggil dispose() setelah selesai. */
export function createProbe(): UjiProbe {
    const apiRequests: string[] = [];
    const consoleErrors: string[] = [];
    let inFlight = 0;

    const priorFetch = window.fetch;
    const originalFetch = priorFetch.bind(window);
    const wrappedFetch: typeof window.fetch = async (input, init) => {
        const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        let path = raw;
        try {
            const parsed = new URL(raw, window.location.origin);
            path = `${parsed.pathname}${parsed.search}`;
        } catch {
            // Alamat aneh: dicatat apa adanya.
        }
        if (!path.startsWith('/api/') || path.startsWith('/api/uji-bot')) return originalFetch(input, init);

        const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
        apiRequests.push(`${method} ${path}`);
        inFlight += 1;
        try {
            return await originalFetch(input, init);
        } finally {
            inFlight -= 1;
        }
    };
    window.fetch = wrappedFetch;

    const originalConsoleError = console.error;
    const patchedConsoleError = (...args: unknown[]) => {
        consoleErrors.push(args.map(describe).join(' ').slice(0, 300));
        originalConsoleError.apply(console, args);
    };
    console.error = patchedConsoleError;

    const onError = (event: ErrorEvent) => {
        consoleErrors.push((event.message || 'Error tak dikenal').slice(0, 300));
    };
    const onRejection = (event: PromiseRejectionEvent) => {
        consoleErrors.push(`Promise ditolak: ${describe(event.reason)}`.slice(0, 300));
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);

    return {
        apiRequests,
        consoleErrors,
        pending: () => inFlight,
        dispose: () => {
            if (window.fetch === wrappedFetch) window.fetch = priorFetch;
            if (console.error === patchedConsoleError) console.error = originalConsoleError;
            window.removeEventListener('error', onError);
            window.removeEventListener('unhandledrejection', onRejection);
        },
    };
}

async function waitUntil(check: () => boolean, timeoutMs: number, intervalMs = 150): Promise<boolean> {
    if (check()) return true;
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
        await sleep(intervalMs);
        if (check()) return true;
    }
    return false;
}

/** Coba berulang sampai ketemu (elemen bisa muncul belakangan). Lempar error terakhir bila habis waktu. */
async function eventually<T>(find: () => T, timeoutMs: number): Promise<T> {
    const end = Date.now() + timeoutMs;
    let lastError: unknown;
    do {
        try {
            return find();
        } catch (err: unknown) {
            lastError = err;
        }
        await sleep(150);
    } while (Date.now() < end);
    throw lastError instanceof Error ? lastError : new Error('Elemen tidak ditemukan.');
}

/** Teks yang terlihat di halaman, tanpa panel uji dan tanpa isi script. */
function pageText(): string {
    const parts: string[] = [];
    for (const child of Array.from(document.body.children)) {
        if (child.hasAttribute(PANEL_ATTR) || IGNORED_TAGS.has(child.tagName)) continue;
        if (child instanceof HTMLElement) parts.push(child.innerText);
    }
    return norm(parts.join(' '));
}

function isShown(el: HTMLElement): boolean {
    if (el.closest(`[${PANEL_ATTR}]`)) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
}

function isDisabled(el: HTMLElement): boolean {
    if (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) return el.disabled;
    return el.getAttribute('aria-disabled') === 'true';
}

function textsOf(el: HTMLElement): string[] {
    const list = [el.innerText, el.getAttribute('aria-label'), el.getAttribute('title'), el instanceof HTMLInputElement ? el.value : null];
    return list.map((t) => norm(t ?? '')).filter(Boolean);
}

function findClickable(text: string): HTMLElement {
    const want = norm(text);
    const all = Array.from(document.querySelectorAll<HTMLElement>(CLICKABLE)).filter(isShown);
    const exact = all.filter((el) => textsOf(el).some((t) => t === want));
    const pool = exact.length > 0 ? exact : all.filter((el) => textsOf(el).some((t) => t.includes(want)));
    const enabled = pool.find((el) => !isDisabled(el));
    if (enabled) return enabled;
    if (pool.length > 0) throw new Error(`Tombol atau tautan "${text}" ada tetapi nonaktif.`);
    throw new Error(`Tidak ada tombol atau tautan "${text}" di halaman.`);
}

function namesOf(field: Field): string[] {
    const labels = field.labels ? Array.from(field.labels).map((l) => l.innerText || l.textContent || '') : [];
    const list = [...labels, field.getAttribute('aria-label') ?? '', field.getAttribute('placeholder') ?? '', field.getAttribute('name') ?? '', field.id];
    return list.map(norm).filter(Boolean);
}

function findField(label: string): Field {
    const want = norm(label);
    const fields = Array.from(document.querySelectorAll<Field>('input, textarea, select'))
        .filter((f) => !(f instanceof HTMLInputElement && SKIPPED_INPUT_TYPES.has(f.type)))
        .filter(isShown);
    const exact = fields.find((f) => namesOf(f).some((n) => n === want));
    const found = exact ?? fields.find((f) => namesOf(f).some((n) => n.includes(want)));
    if (!found) throw new Error(`Tidak ada isian berlabel "${label}" di halaman.`);
    return found;
}

function setNativeValue(field: Field, value: string): void {
    const proto =
        field instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : field instanceof HTMLSelectElement
              ? HTMLSelectElement.prototype
              : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(field, value);
    else field.value = value;
}

/** Mengisi isian React yang dikontrol: lewat setter asli lalu kirim event input dan change. */
function fillField(field: Field, value: string): void {
    field.scrollIntoView({ block: 'center' });
    field.focus();
    if (field instanceof HTMLSelectElement) {
        const option = Array.from(field.options).find((o) => o.value === value || norm(o.text) === norm(value));
        if (!option) throw new Error(`Pilihan "${value}" tidak ada di isian ini.`);
        setNativeValue(field, option.value);
        field.dispatchEvent(new Event('change', { bubbles: true }));
        return;
    }
    setNativeValue(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
}

function pressKey(key: string): void {
    const active = document.activeElement;
    const target = active instanceof HTMLElement && active !== document.body ? active : document.body;
    for (const type of ['keydown', 'keypress', 'keyup']) {
        target.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true }));
    }
}

/** Tunggu request yang sedang berjalan selesai supaya hasil klik sempat tampil. */
async function settle(probe: UjiProbe): Promise<void> {
    await sleep(250);
    await waitUntil(() => probe.pending() === 0, 4000, 100);
    await sleep(150);
}

/** Jalankan satu langkah. Melempar Error berisi alasan bila langkah gagal. */
export async function runDomStep(step: DomStep, probe: UjiProbe): Promise<void> {
    switch (step.kind) {
        case 'wait-login':
            // Tab ini sudah login (halaman baru tampil setelah login), jadi tidak ada yang ditunggu.
            return;
        case 'wait':
            await sleep(step.seconds * 1000);
            return;
        case 'click': {
            const el = await eventually(() => findClickable(step.text), STEP_TIMEOUT_MS);
            el.scrollIntoView({ block: 'center' });
            el.click();
            await settle(probe);
            return;
        }
        case 'fill': {
            const field = await eventually(() => findField(step.label), STEP_TIMEOUT_MS);
            fillField(field, step.value);
            await sleep(150);
            return;
        }
        case 'press':
            pressKey(step.key);
            await settle(probe);
            return;
        case 'see-text': {
            const want = norm(step.text);
            if (!(await waitUntil(() => pageText().includes(want), STEP_TIMEOUT_MS))) {
                throw new Error(`Teks "${step.text}" tidak muncul dalam ${STEP_TIMEOUT_MS / 1000} detik.`);
            }
            return;
        }
        case 'no-text':
            await sleep(500);
            if (pageText().includes(norm(step.text))) throw new Error(`Teks "${step.text}" masih tampil di halaman.`);
            return;
        case 'see-url': {
            const current = () => `${window.location.pathname}${window.location.search}`;
            if (!(await waitUntil(() => current().includes(step.part), STEP_TIMEOUT_MS))) {
                throw new Error(`Alamat halaman tidak memuat "${step.part}" (sekarang ${current()}).`);
            }
            return;
        }
        case 'see-request':
            if (!(await waitUntil(() => probe.apiRequests.some((r) => r.includes(step.part)), REQUEST_TIMEOUT_MS))) {
                throw new Error(`Tidak ada request API yang memuat "${step.part}". Terlihat: ${probe.apiRequests.join(', ') || '(kosong)'}`);
            }
            return;
        case 'no-console-error':
            if (probe.consoleErrors.length > 0) {
                throw new Error(`Ada ${probe.consoleErrors.length} console error: ${probe.consoleErrors[0]}`);
            }
            return;
    }
}

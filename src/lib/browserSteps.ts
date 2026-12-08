// Murni (tanpa Playwright): membaca Langkah berawalan "Chrome:" menjadi daftar langkah browser.
// Dipakai di client (validasi dan tombol) dan di server (eksekusi). Daftar langkah juga dipakai berkas uji-bot.

export type BrowserStep =
    | { kind: 'open'; target: string }
    | { kind: 'wait-login'; until: string | null }
    | { kind: 'click'; text: string }
    | { kind: 'fill'; label: string; value: string }
    | { kind: 'press'; key: string }
    | { kind: 'wait'; seconds: number }
    | { kind: 'see-text'; text: string }
    | { kind: 'no-text'; text: string }
    | { kind: 'see-url'; part: string }
    | { kind: 'see-request'; part: string }
    | { kind: 'no-console-error' };

export interface PlannedStep {
    /** Teks langkah apa adanya, untuk log. */
    label: string;
    step: BrowserStep;
}

export interface BrowserPlan {
    steps: PlannedStep[];
    /** Kosong bila semua langkah dikenali dan aman. */
    errors: string[];
}

export const MAX_BROWSER_STEPS = 30;
export const MAX_WAIT_SECONDS = 30;

const LANGKAH_LINE = /^\s*-?\s*Langkah:\s*(.*)$/im;
const CHROME_PREFIX = /^chrome\s*:\s*/i;
const CURLY_QUOTES = /[\u201C\u201D\u201E\u00AB\u00BB]/g;
const SECRET_LABEL = /pass|sandi|token|otp|secret|kunci|\bpin\b/i;
const LOCAL_URL = /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1)(?::\d{2,5})?(?:[/?#]\S*)?$/i;

interface Rule {
    regex: RegExp;
    build: (m: RegExpMatchArray) => BrowserStep | string;
}

const RULES: Rule[] = [
    {
        regex: /^buka\s+(\S+)$/i,
        build: (m) =>
            m[1].startsWith('/') || LOCAL_URL.test(m[1])
                ? { kind: 'open', target: m[1] }
                : `buka hanya menerima path (/halaman) atau alamat localhost: ${m[1]}`,
    },
    {
        regex: /^tunggu\s+login\s+manual(?:\s+sampai\s+"([^"]+)")?$/i,
        build: (m) => ({ kind: 'wait-login', until: m[1] ?? null }),
    },
    {
        regex: /^tunggu\s+(\d+(?:[.,]\d+)?)\s*(?:detik|dtk|s)$/i,
        build: (m) => {
            const seconds = Number(m[1].replace(',', '.'));
            return seconds > MAX_WAIT_SECONDS
                ? `tunggu maksimal ${MAX_WAIT_SECONDS} detik per langkah`
                : { kind: 'wait', seconds };
        },
    },
    { regex: /^klik\s+"([^"]+)"$/i, build: (m) => ({ kind: 'click', text: m[1] }) },
    {
        regex: /^isi\s+"([^"]+)"\s+dengan\s+"([^"]*)"$/i,
        build: (m) =>
            SECRET_LABEL.test(m[1])
                ? `isi "${m[1]}" ditolak: kata sandi, token, dan OTP tidak boleh diisi bot, pakai tunggu login manual`
                : { kind: 'fill', label: m[1], value: m[2] },
    },
    { regex: /^tekan\s+"([^"]+)"$/i, build: (m) => ({ kind: 'press', key: m[1] }) },
    { regex: /^lihat\s+teks\s+"([^"]+)"$/i, build: (m) => ({ kind: 'see-text', text: m[1] }) },
    { regex: /^tidak\s+ada\s+teks\s+"([^"]+)"$/i, build: (m) => ({ kind: 'no-text', text: m[1] }) },
    { regex: /^lihat\s+url\s+"([^"]+)"$/i, build: (m) => ({ kind: 'see-url', part: m[1] }) },
    { regex: /^ada\s+request\s+"([^"]+)"$/i, build: (m) => ({ kind: 'see-request', part: m[1] }) },
    { regex: /^tanpa\s+error\s+console$/i, build: () => ({ kind: 'no-console-error' }) },
];

function normalizePiece(piece: string): string {
    return piece.trim().replace(/\.+$/, '').trim();
}

/** Pisahkan di titik koma yang berada di luar tanda kutip. */
function splitSteps(text: string): string[] {
    const parts: string[] = [];
    let current = '';
    let quoted = false;
    for (const ch of text) {
        if (ch === '"') quoted = !quoted;
        if (ch === ';' && !quoted) {
            parts.push(current);
            current = '';
            continue;
        }
        current += ch;
    }
    parts.push(current);
    return parts.map(normalizePiece).filter(Boolean);
}

function parseOne(text: string): BrowserStep | string {
    for (const rule of RULES) {
        const m = text.match(rule.regex);
        if (m) return rule.build(m);
    }
    return `Langkah tidak dikenali: ${text}`;
}

/** Daftar potongan langkah (satu teks per langkah) menjadi rencana. Dipakai Chrome: dan berkas uji-bot. */
export function parseStepList(pieces: string[], emptyMessage = 'Langkah Chrome kosong.'): BrowserPlan {
    const cleaned = pieces.map((p) => normalizePiece(p.replace(CURLY_QUOTES, '"'))).filter(Boolean);
    const steps: PlannedStep[] = [];
    const errors: string[] = [];

    if (cleaned.length === 0) errors.push(emptyMessage);
    if (cleaned.length > MAX_BROWSER_STEPS) errors.push(`Terlalu banyak langkah (maksimal ${MAX_BROWSER_STEPS}).`);

    for (const piece of cleaned.slice(0, MAX_BROWSER_STEPS)) {
        const parsed = parseOne(piece);
        if (typeof parsed === 'string') errors.push(parsed);
        else steps.push({ label: piece, step: parsed });
    }
    return { steps, errors };
}

/** Null bila Langkah bukan uji Chrome (tidak berawalan "Chrome:"). */
export function parseBrowserPlan(raw: string): BrowserPlan | null {
    const text = (LANGKAH_LINE.exec(raw)?.[1] ?? '').trim().replace(CURLY_QUOTES, '"');
    if (!CHROME_PREFIX.test(text)) return null;
    return parseStepList(splitSteps(text.replace(CHROME_PREFIX, '')));
}

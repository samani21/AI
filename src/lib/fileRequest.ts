// Murni (tanpa fs): membaca daftar berkas yang diminta AI dan menyusun teks salinan untuk chat.
import type { ApiResponse } from './types';

export type ReadStatus = 'ok' | 'tidak-ada' | 'diblokir' | 'terlalu-besar' | 'bukan-teks' | 'error';

export interface ReadFileItem {
    path: string;
    status: ReadStatus;
    content?: string;
    message?: string;
}

export interface ReadFilesResponse extends ApiResponse {
    repoId?: string;
    files?: ReadFileItem[];
}

export type RequestSource = 'blok' | 'belum-ada' | 'baris' | 'kosong';

export interface FileRequest {
    paths: string[];
    source: RequestSource;
    /** Teks di dalam blok minta-berkas yang ditolak (bentuk path salah atau tidak aman). */
    rejected: string[];
    /** Jumlah path yang dibuang karena melebihi batas. */
    overflow: number;
}

export const MAX_REQUEST_FILES = 40;
export const MAX_FILE_BYTES = 300_000;

const SEGMENT = /^[A-Za-z0-9_@.[\]()+-]+$/;
const BULLET = /^\s*(?:[-*]|\d+\.)\s+/;
const BLOCK_OPEN = /^\s*(`{3,}|~{3,})\s*minta-berkas\s*$/i;
const FENCE_ONLY = /^(`{3,}|~{3,})$/;
const LOOSE_LINE = /^\s*(?:(?:[-*]|\d+\.)\s+)?`?([^\s`]+)`?[,;.]?\s*$/;
const BELUM_ADA = /belum\s+ada/i;
// Path berekstensi di dalam kalimat; tidak boleh menempel pada karakter path lain di depannya.
const PATH_IN_TEXT = /(?<![A-Za-z0-9_@.[\]()+/-])(?:[A-Za-z0-9_@.[\]()+-]+\/)*[A-Za-z0-9_@.[\]()+-]+\.[A-Za-z0-9]{1,8}(?![A-Za-z0-9_])/g;

/** Path relatif yang aman dibaca: tanpa "..", tanpa awalan "/" atau drive, tanpa spasi. */
export function normalizePath(raw: string): string | null {
    const p = raw
        .trim()
        .replace(/^[`'"]+|[`'",;:]+$/g, '')
        .replace(/\\/g, '/')
        .replace(/^\.\//, '');
    if (!p || p.length > 200) return null;
    const segments = p.split('/');
    if (segments.some((s) => s === '.' || s === '..' || !SEGMENT.test(s))) return null;
    return p;
}

/** Nama berkas harus punya ekstensi (atau berawalan titik seperti .gitignore). */
function hasExtension(p: string): boolean {
    const last = p.slice(p.lastIndexOf('/') + 1);
    return /^[^.].*\.[A-Za-z0-9]{1,8}$/.test(last) || /^\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)*$/.test(last);
}

const SECRET_DIRS = new Set(['.git', 'node_modules', 'bot-databases', 'prompt-backups', '.bot-uploads', 'vendor', 'storage']);
const SECRET_FILES = new Set(['bot-config.json', 'bot-projects.json', '.npmrc', '.netrc']);
const SECRET_NAME =
    /^(?:\.env(?:\..*)?|.*\.(?:pem|key|p12|pfx|crt|keystore)|id_rsa.*|id_ed25519.*|credentials(?:\..*)?|secrets?(?:\..*)?|service-account.*\.json)$/i;
const SAFE_ENV = /^\.env\.(?:example|sample)$/i;

/** Berkas rahasia atau folder terlarang: tidak pernah dibaca oleh halaman Salin berkas. */
export function isSecretPath(p: string): boolean {
    const segments = p.split('/');
    const name = segments[segments.length - 1] ?? '';
    if (segments.slice(0, -1).some((s) => SECRET_DIRS.has(s.toLowerCase()))) return true;
    if (SECRET_DIRS.has(name.toLowerCase())) return true;
    if (SECRET_FILES.has(name.toLowerCase())) return true;
    if (SAFE_ENV.test(name)) return false;
    return SECRET_NAME.test(name);
}

function readBlocks(lines: string[]): { found: boolean; tokens: string[] } {
    const tokens: string[] = [];
    let fence: string | null = null;
    let found = false;

    for (const line of lines) {
        const t = line.trim();
        if (fence === null) {
            const open = BLOCK_OPEN.exec(line);
            if (open) {
                fence = open[1];
                found = true;
            }
            continue;
        }
        const close = FENCE_ONLY.exec(t);
        if (close && close[1][0] === fence[0] && close[1].length >= fence.length) {
            fence = null;
            continue;
        }
        const first = t.replace(BULLET, '').trim().split(/\s+/)[0] ?? '';
        if (first) tokens.push(first);
    }
    return { found, tokens };
}

/**
 * Format jawaban lama, dengan atau tanpa poin dan backtick (salinan dari layar kehilangan keduanya):
 * "- `a.ts`, `b.ts`, belum ada." atau "a.ts, b.ts, belum ada. Penjelasan...".
 * Hanya bagian baris SEBELUM kata "belum ada" yang dibaca.
 */
function readBelumAda(lines: string[]): string[] {
    const out: string[] = [];
    for (const line of lines) {
        const hit = BELUM_ADA.exec(line);
        if (!hit) continue;
        const head = line.slice(0, hit.index).replace(/`/g, ' ');
        for (const m of head.matchAll(PATH_IN_TEXT)) out.push(m[0]);
    }
    return out;
}

/** Ketik manual: baris yang hanya berisi satu path. */
function readLoose(lines: string[]): string[] {
    const out: string[] = [];
    for (const line of lines) {
        const m = LOOSE_LINE.exec(line);
        if (m) out.push(m[1]);
    }
    return out;
}

export function parseFileRequest(text: string): FileRequest {
    const lines = text.split(/\r?\n/);
    const block = readBlocks(lines);

    let source: RequestSource = 'kosong';
    let tokens: string[] = [];
    if (block.found) {
        source = 'blok';
        tokens = block.tokens;
    } else {
        tokens = readBelumAda(lines);
        if (tokens.length > 0) {
            source = 'belum-ada';
        } else {
            tokens = readLoose(lines);
            if (tokens.length > 0) source = 'baris';
        }
    }

    const lenient = source === 'blok';
    const seen = new Set<string>();
    const rejected: string[] = [];
    for (const token of tokens) {
        const p = normalizePath(token);
        if (!p || (!lenient && !hasExtension(p))) {
            if (lenient) rejected.push(token);
            continue;
        }
        seen.add(p);
    }

    const all = [...seen];
    const paths = all.slice(0, MAX_REQUEST_FILES);
    return {
        paths,
        source: paths.length === 0 && !lenient ? 'kosong' : source,
        rejected,
        overflow: all.length - paths.length,
    };
}

const LANG: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    mjs: 'javascript',
    cjs: 'javascript',
    json: 'json',
    md: 'markdown',
    css: 'css',
    scss: 'scss',
    php: 'php',
    sql: 'sql',
    prisma: 'prisma',
    yml: 'yaml',
    yaml: 'yaml',
    html: 'html',
    vue: 'vue',
    xml: 'xml',
    sh: 'bash',
    ps1: 'powershell',
};

const langOf = (p: string): string => LANG[p.slice(p.lastIndexOf('.') + 1).toLowerCase()] ?? '';

/** Pagar dibuat lebih panjang dari deretan backtick terpanjang di isi berkas. */
function fenceFor(content: string): string {
    let longest = 0;
    for (const m of content.matchAll(/`{3,}/g)) longest = Math.max(longest, m[0].length);
    return '`'.repeat(Math.max(3, longest + 1));
}

export function formatFileForChat(tag: string, filePath: string, content: string): string {
    const fence = fenceFor(content);
    const body = content.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    return `### [${tag}] ${filePath}\n${fence}${langOf(filePath)}\n${body}\n${fence}`;
}

export const isCopyable = (f: ReadFileItem): boolean => f.status === 'ok' && f.content !== undefined;

export function formatAllForChat(tag: string, files: ReadFileItem[]): string {
    return files
        .filter(isCopyable)
        .map((f) => formatFileForChat(tag, f.path, f.content ?? ''))
        .join('\n\n');
}

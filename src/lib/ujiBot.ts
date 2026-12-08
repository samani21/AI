// Murni (tanpa fs dan tanpa DOM): format berkas uji-bot, rujukan di Langkah, dan hash URL uji.
import { parseStepList, type BrowserStep, type PlannedStep } from './browserSteps';
import type { ApiResponse } from './types';

export const UJI_DIR = 'uji-bot';
export const MAX_UJI_FILE_BYTES = 200000;

const MAX_DATA_KEYS = 20;
const MAX_DATA_CHARS = 20000;
const PAKET_PATTERN = '[a-z0-9]+(?:-[a-z0-9]+)*';
const PAKET_ONLY = new RegExp(`^${PAKET_PATTERN}$`);
const NOMOR_ONLY = /^\d{1,3}$/;
const HASH_ID = new RegExp(`^(${PAKET_PATTERN})\\.(\\d{1,3})$`);
const REF_TEXT = new RegExp(`^browser\\s*:\\s*jalankan\\s+uji-bot/(${PAKET_PATTERN})-(\\d{1,3})\\.json\\.?$`, 'i');
const LANGKAH_LINE = /^\s*-?\s*Langkah:\s*(.*)$/im;
const REPO_ID = /^[a-z0-9_-]{1,40}$/i;
const DATA_KEY = /^[a-zA-Z0-9_]{1,40}$/;
const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export interface UjiRef {
    paket: string;
    nomor: string;
}

export interface UjiHash {
    ref: UjiRef;
    repoId?: string;
}

export interface UjiDefinition {
    judul: string;
    /** Langkah sudah di-parse dan isian {{nama}} sudah diganti dari data. */
    steps: PlannedStep[];
}

export interface UjiParseResult {
    definition: UjiDefinition | null;
    errors: string[];
}

export interface UjiStartResponse extends ApiResponse {
    repoId?: string;
    judul?: string;
    jumlahLangkah?: number;
}

export interface UjiReadResponse extends ApiResponse {
    repoId?: string;
    definition?: UjiDefinition;
}

export type ApiLike = ApiResponse;

export interface UjiStatusResponse extends ApiResponse {
    done?: boolean;
    passed?: boolean;
    log?: string;
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function isUjiRef(paket: string, nomor: string): boolean {
    return PAKET_ONLY.test(paket) && NOMOR_ONLY.test(nomor);
}

export const ujiId = (ref: UjiRef): string => `${ref.paket}.${ref.nomor}`;

/** Path berkas bot relatif akar repo. */
export const ujiFile = (ref: UjiRef): string => `${UJI_DIR}/${ref.paket}-${ref.nomor}.json`;

/** Hash URL, mis. "#uji=ujiurl.1&repo=bot". */
export function ujiHash(ref: UjiRef, repoId?: string): string {
    return `#uji=${ujiId(ref)}${repoId ? `&repo=${encodeURIComponent(repoId)}` : ''}`;
}

export function parseUjiHash(hash: string): UjiHash | null {
    const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const match = HASH_ID.exec(params.get('uji') ?? '');
    if (!match) return null;
    const repo = params.get('repo') ?? '';
    return { ref: { paket: match[1], nomor: match[2] }, repoId: REPO_ID.test(repo) ? repo : undefined };
}

/** Null bila Langkah bukan "Browser: jalankan uji-bot/<paket>-<nomor>.json". */
export function parseUjiRef(raw: string): UjiRef | null {
    const text = (LANGKAH_LINE.exec(raw)?.[1] ?? '').replace(/`/g, '').trim();
    const match = REF_TEXT.exec(text);
    return match ? { paket: match[1].toLowerCase(), nomor: match[2] } : null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function isLocalPath(target: string): boolean {
    return target.startsWith('/') && !target.startsWith('//') && !target.includes('\\') && !/\s/.test(target);
}

function readData(value: unknown, errors: string[]): Record<string, string> {
    const data: Record<string, string> = {};
    if (value === undefined) return data;
    if (!isRecord(value)) {
        errors.push('"data" harus berupa objek (nama: teks).');
        return data;
    }
    const keys = Object.keys(value);
    if (keys.length > MAX_DATA_KEYS) errors.push(`"data" maksimal ${MAX_DATA_KEYS} isian.`);
    for (const key of keys.slice(0, MAX_DATA_KEYS)) {
        const item = value[key];
        if (!DATA_KEY.test(key)) errors.push(`Nama data tidak valid: "${key}" (hanya huruf, angka, garis bawah).`);
        else if (typeof item !== 'string') errors.push(`Data "${key}" harus berupa teks.`);
        else if (item.length > MAX_DATA_CHARS) errors.push(`Data "${key}" terlalu panjang (maksimal ${MAX_DATA_CHARS} karakter).`);
        else data[key] = item;
    }
    return data;
}

function substitute(text: string, data: Record<string, string>, missing: Set<string>): string {
    return text.replace(PLACEHOLDER, (_match: string, key: string) => {
        if (Object.prototype.hasOwnProperty.call(data, key)) return data[key];
        missing.add(key);
        return '';
    });
}

function applyData(step: BrowserStep, data: Record<string, string>, missing: Set<string>): BrowserStep {
    const s = (text: string) => substitute(text, data, missing);
    switch (step.kind) {
        case 'open':
            return { kind: 'open', target: s(step.target) };
        case 'click':
            return { kind: 'click', text: s(step.text) };
        case 'fill':
            return { kind: 'fill', label: s(step.label), value: s(step.value) };
        case 'press':
            return { kind: 'press', key: s(step.key) };
        case 'see-text':
            return { kind: 'see-text', text: s(step.text) };
        case 'no-text':
            return { kind: 'no-text', text: s(step.text) };
        case 'see-url':
            return { kind: 'see-url', part: s(step.part) };
        case 'see-request':
            return { kind: 'see-request', part: s(step.part) };
        default:
            return step;
    }
}

/** Membaca isi berkas uji-bot/<paket>-<nomor>.json dan memvalidasinya. */
export function parseUjiFile(text: string): UjiParseResult {
    let raw: unknown;
    try {
        raw = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
        return { definition: null, errors: ['Berkas bukan JSON yang valid.'] };
    }
    if (!isRecord(raw)) return { definition: null, errors: ['Isi berkas harus berupa objek JSON.'] };

    const errors: string[] = [];
    const judul = typeof raw.judul === 'string' ? raw.judul.trim().slice(0, 200) : '';
    const data = readData(raw.data, errors);

    const langkah = raw.langkah;
    if (!Array.isArray(langkah) || langkah.length === 0 || !langkah.every((l): l is string => typeof l === 'string')) {
        errors.push('"langkah" harus berupa daftar teks (minimal satu).');
        return { definition: null, errors };
    }

    const plan = parseStepList(langkah, 'Daftar langkah kosong.');
    errors.push(...plan.errors);

    const missing = new Set<string>();
    const steps: PlannedStep[] = plan.steps.map(({ label, step }) => ({ label, step: applyData(step, data, missing) }));
    for (const key of missing) errors.push(`Data "{{${key}}}" dipakai di langkah tetapi tidak ada di "data".`);
    for (const { label, step } of steps) {
        if (step.kind === 'open' && !isLocalPath(step.target)) {
            errors.push(`buka hanya menerima path yang diawali "/" (bukan alamat lain): ${label}`);
        }
    }

    if (errors.length > 0) return { definition: null, errors };
    return { definition: { judul: judul || 'Uji tanpa judul', steps }, errors: [] };
}

/** Panggil /api/uji-bot. Membaca JSON apa adanya, termasuk saat server menjawab 4xx. */
export async function callUji<T extends ApiResponse>(body: Record<string, unknown>): Promise<T> {
    const res = await fetch('/api/uji-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    try {
        return (await res.json()) as T;
    } catch {
        return { success: false, message: `Respons server tidak terbaca (HTTP ${res.status}).` } as T;
    }
}

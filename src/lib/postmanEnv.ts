import fs from 'fs/promises';
import path from 'path';
import { HttpError } from './response';
import type { BotConfig, PostmanEnvVar } from './types';

// Berisi token: jangan di-commit (tambahkan ke .gitignore).
const ENV_FILE = path.join(process.cwd(), 'postman-env.json');
const KEY_RE = /^[A-Za-z_][\w.-]{0,99}$/;
const SECRET_KEY_RE = /token|password|secret|key/i;
const MAX_VARS = 300;
const MAX_VALUE = 8000;

export function sanitizeEnvVars(value: unknown): PostmanEnvVar[] {
    if (!Array.isArray(value)) throw new HttpError(400, 'Format variabel env tidak valid.');
    if (value.length > MAX_VARS) throw new HttpError(400, `Variabel terlalu banyak (maks ${MAX_VARS}).`);

    const map = new Map<string, PostmanEnvVar>();
    for (const entry of value as Partial<PostmanEnvVar>[]) {
        const key = String(entry.key ?? '').trim();
        if (!KEY_RE.test(key)) throw new HttpError(400, `Nama variabel tidak valid: ${key || '(kosong)'}`);
        const val = String(entry.value ?? '');
        if (val.length > MAX_VALUE) throw new HttpError(400, `Nilai variabel "${key}" terlalu panjang.`);
        map.set(key, { key, value: val, secret: entry.secret === true, enabled: entry.enabled !== false });
    }
    return [...map.values()];
}

export async function readEnvVars(): Promise<PostmanEnvVar[]> {
    let text: string;
    try {
        text = await fs.readFile(ENV_FILE, 'utf-8');
    } catch (err: unknown) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw err;
    }
    try {
        return sanitizeEnvVars(JSON.parse(text));
    } catch {
        throw new HttpError(500, 'postman-env.json rusak. Hapus file itu atau simpan ulang env dari halaman Postman.');
    }
}

export async function writeEnvVars(vars: PostmanEnvVar[]): Promise<void> {
    await fs.writeFile(ENV_FILE, `${JSON.stringify(vars, null, 2)}\n`, 'utf-8');
}

/**
 * Perbarui/tambah variabel hasil script. Variabel baru ditaruh di atas.
 * Mengembalikan nama variabel yang diterima (nama tidak valid dilewati).
 */
export async function upsertEnvVars(changes: Record<string, string>): Promise<string[]> {
    const current = await readEnvVars();
    const index = new Map(current.map((v, i) => [v.key, i]));
    const fresh: PostmanEnvVar[] = [];
    const accepted: string[] = [];

    for (const [key, value] of Object.entries(changes)) {
        if (!KEY_RE.test(key) || value.length > MAX_VALUE) continue;
        accepted.push(key);
        const at = index.get(key);
        if (at === undefined) fresh.push({ key, value, secret: SECRET_KEY_RE.test(key), enabled: true });
        else current[at] = { ...current[at], value, enabled: true };
    }

    if (accepted.length > 0) await writeEnvVars([...fresh, ...current].slice(0, MAX_VARS));
    return accepted;
}

/** Nilai bawaan dari Pengaturan bot, ditimpa env yang aktif dan tidak kosong. */
export function mergeWithConfig(config: BotConfig, saved: PostmanEnvVar[]): PostmanEnvVar[] {
    const map = new Map<string, PostmanEnvVar>();
    const defaults: PostmanEnvVar[] = [
        { key: 'baseUrl', value: config.baseUrl, secret: false, enabled: true },
        { key: 'frontendUrl', value: config.feUrl, secret: false, enabled: true },
        { key: 'token', value: config.tokenPlayer, secret: true, enabled: true },
        { key: 'tokenAdmin', value: config.tokenAdmin, secret: true, enabled: true },
    ];
    for (const d of defaults) if (d.value) map.set(d.key, d);
    for (const v of saved) if (v.enabled && v.value !== '') map.set(v.key, v);
    return [...map.values()];
}
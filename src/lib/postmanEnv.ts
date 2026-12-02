import fs from 'fs/promises';
import path from 'path';
import { readProjects } from './config';
import { HttpError } from './response';
import type { BotConfig, PostmanEnvVar } from './types';

// Berisi token: jangan di-commit (masukkan folder postman-env/ dan postman-env.json ke .gitignore).
const ENV_DIR = path.join(process.cwd(), 'postman-env');
const LEGACY_ENV_FILE = path.join(process.cwd(), 'postman-env.json');
const MAIN_TAB_ID = 'p-main';
const TAB_ID_RE = /^p-[a-z0-9]{1,16}$/;
const KEY_RE = /^[A-Za-z_][\w.-]{0,99}$/;
const SECRET_KEY_RE = /token|password|secret|key/i;
const MAX_VARS = 300;
const MAX_VALUE = 8000;

/** Id tab project yang sedang aktif di server. */
export async function activeEnvTabId(): Promise<string> {
    return (await readProjects()).activeTabId;
}

/** Tab yang diminta, atau tab aktif bila tidak disebut. Id divalidasi karena jadi nama file. */
async function resolveTab(tabId?: string): Promise<string> {
    const id = tabId ?? (await activeEnvTabId());
    if (!TAB_ID_RE.test(id)) throw new HttpError(400, 'Id tab tidak valid.');
    return id;
}

const envFileOf = (tabId: string): string => path.join(ENV_DIR, `${tabId}.json`);

async function readFileOrNull(file: string): Promise<string | null> {
    try {
        return await fs.readFile(file, 'utf-8');
    } catch (err: unknown) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw err;
    }
}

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

/** Env milik satu tab project (bawaan: tab aktif). */
export async function readEnvVars(tabId?: string): Promise<PostmanEnvVar[]> {
    const id = await resolveTab(tabId);
    let text = await readFileOrNull(envFileOf(id));
    // Env lama (satu untuk semua project) hanya diwariskan ke tab utama, selama berkas barunya belum ada.
    if (text === null && id === MAIN_TAB_ID) text = await readFileOrNull(LEGACY_ENV_FILE);
    if (text === null) return [];
    try {
        return sanitizeEnvVars(JSON.parse(text));
    } catch {
        throw new HttpError(
            500,
            'Berkas env Postman tab ini rusak. Hapus berkasnya di folder postman-env atau simpan ulang env dari halaman Postman.',
        );
    }
}

export async function writeEnvVars(vars: PostmanEnvVar[], tabId?: string): Promise<void> {
    const id = await resolveTab(tabId);
    await fs.mkdir(ENV_DIR, { recursive: true });
    await fs.writeFile(envFileOf(id), `${JSON.stringify(vars, null, 2)}\n`, 'utf-8');
}

/**
 * Perbarui/tambah variabel hasil script. Variabel baru ditaruh di atas.
 * Mengembalikan nama variabel yang diterima (nama tidak valid dilewati).
 */
export async function upsertEnvVars(changes: Record<string, string>, tabId?: string): Promise<string[]> {
    const id = await resolveTab(tabId);
    const current = await readEnvVars(id);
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

    if (accepted.length > 0) await writeEnvVars([...fresh, ...current].slice(0, MAX_VARS), id);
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

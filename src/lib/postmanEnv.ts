import fs from 'fs/promises';
import path from 'path';
import { readProjects } from './config';
import { assertCollectionPath } from './postmanCollection';
import { HttpError } from './response';
import type {
    BotConfig,
    PostmanEnvName,
    PostmanEnvVar,
    PostmanLoginAccount,
    PostmanLoginConfig,
    PostmanLoginInput,
    PostmanLoginMap,
} from './types';

// Berisi token dan password: jangan di-commit (masukkan folder postman-env/ dan postman-env.json ke .gitignore).
const ENV_DIR = path.join(process.cwd(), 'postman-env');
const LEGACY_ENV_FILE = path.join(process.cwd(), 'postman-env.json');
const MAIN_TAB_ID = 'p-main';
const TAB_ID_RE = /^p-[a-z0-9]{1,16}$/;
const KEY_RE = /^[A-Za-z_][\w.-]{0,99}$/;
const REQUEST_KEY_RE = /^\d+(\/\d+)*$/;
const SECRET_KEY_RE = /token|password|secret|key/i;
const ENV_NAMES: readonly PostmanEnvName[] = ['local', 'production'];
const MAX_VARS = 300;
const MAX_VALUE = 8000;
const MAX_MAPS = 10;
const MAX_ACCOUNTS = 10;
const MAX_ACCOUNT_NAME = 40;

/** Isi berkas env satu tab: dua env dan pengaturan login (tanpa password). */
interface EnvStore {
    envs: Partial<Record<PostmanEnvName, PostmanEnvVar[]>>;
    login: PostmanLoginConfig | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const textOf = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Nama env dari request; kosong = local. */
export function parseEnvName(value: unknown): PostmanEnvName {
    if (value === undefined || value === null || value === '') return 'local';
    if (value === 'local' || value === 'production') return value;
    throw new HttpError(400, 'Nama env tidak valid.');
}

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

// ---------- Pengaturan login ----------

function sanitizeLoginInput(value: unknown, label: string, required: boolean): PostmanLoginInput {
    const raw = isRecord(value) ? value : {};
    const field = textOf(raw.field, 100);
    const envVar = textOf(raw.envVar, 100);
    if (field === '' && envVar === '') {
        if (required) throw new HttpError(400, `${label}: nama field dan variabel env wajib diisi.`);
        return { field: '', envVar: '' };
    }
    if (field === '' || !KEY_RE.test(envVar)) {
        throw new HttpError(400, `${label}: nama field dan nama variabel env yang valid wajib diisi.`);
    }
    return { field, envVar };
}

/** Pemetaan respons ke env; dipakai untuk pemetaan bawaan dan pemetaan khusus akun. */
function sanitizeMaps(value: unknown): PostmanLoginMap[] {
    const rawMaps = Array.isArray(value) ? (value as unknown[]) : [];
    if (rawMaps.length > MAX_MAPS) throw new HttpError(400, `Pemetaan respons terlalu banyak (maks ${MAX_MAPS}).`);
    return rawMaps.map((entry): PostmanLoginMap => {
        const raw = isRecord(entry) ? entry : {};
        const mapPath = textOf(raw.path, 200);
        const envVar = textOf(raw.envVar, 100);
        if (mapPath === '' || !KEY_RE.test(envVar)) {
            throw new HttpError(400, 'Pemetaan respons: path dan nama variabel env yang valid wajib diisi.');
        }
        return { path: mapPath, envVar };
    });
}

/**
 * Daftar akun login; nama harus unik dan nama variabel env harus valid. Hanya nama variabel yang disimpan, bukan nilainya.
 * Akun dengan `requestKey` memakai request login sendiri (field boleh berbeda);
 * akun tanpa `requestKey` memakai request bawaan, dan field khusus apa pun dibuang.
 * Pemetaan respons (`maps`) boleh dimiliki akun mana pun, mis. supaya token akun customer disimpan ke token_customer;
 * kosong berarti memakai pemetaan bawaan.
 */
function sanitizeAccounts(value: unknown, defaultUsesIdentity: boolean): PostmanLoginAccount[] {
    const rawAccounts = Array.isArray(value) ? (value as unknown[]) : [];
    if (rawAccounts.length > MAX_ACCOUNTS) throw new HttpError(400, `Akun login terlalu banyak (maks ${MAX_ACCOUNTS}).`);

    const names = new Set<string>();
    return rawAccounts.map((entry): PostmanLoginAccount => {
        const raw = isRecord(entry) ? entry : {};
        const name = textOf(raw.name, MAX_ACCOUNT_NAME);
        if (name === '') throw new HttpError(400, 'Akun login: nama tombol wajib diisi.');
        const lower = name.toLowerCase();
        if (names.has(lower)) throw new HttpError(400, `Akun login: nama tombol "${name}" dipakai dua kali.`);
        names.add(lower);

        const identityVar = textOf(raw.identityVar, 100);
        const passwordVar = textOf(raw.passwordVar, 100);
        if (!KEY_RE.test(passwordVar)) {
            throw new HttpError(400, `Akun "${name}": nama variabel env password tidak valid.`);
        }

        const requestKey = textOf(raw.requestKey, 100);
        if (requestKey === '') {
            if (defaultUsesIdentity && !KEY_RE.test(identityVar)) {
                throw new HttpError(400, `Akun "${name}": nama variabel env identitas tidak valid.`);
            }
            const ownMaps = sanitizeMaps(raw.maps);
            return {
                name,
                identityVar: defaultUsesIdentity ? identityVar : '',
                passwordVar,
                ...(ownMaps.length > 0 ? { maps: ownMaps } : {}),
            };
        }

        // Request login khusus akun ini.
        if (!REQUEST_KEY_RE.test(requestKey)) {
            throw new HttpError(400, `Akun "${name}": request login khusus tidak valid.`);
        }
        const requestName = textOf(raw.requestName, 200);
        if (requestName === '') throw new HttpError(400, `Akun "${name}": nama request login khusus kosong.`);
        const passwordField = textOf(raw.passwordField, 100);
        if (passwordField === '') throw new HttpError(400, `Akun "${name}": nama field password wajib diisi.`);
        const identityField = textOf(raw.identityField, 100);
        if (identityField !== '' && !KEY_RE.test(identityVar)) {
            throw new HttpError(400, `Akun "${name}": nama variabel env identitas tidak valid.`);
        }
        return {
            name,
            identityVar: identityField === '' ? '' : identityVar,
            passwordVar,
            requestKey,
            requestName,
            identityField,
            passwordField,
            maps: sanitizeMaps(raw.maps),
        };
    });
}

export function sanitizeLoginConfig(value: unknown): PostmanLoginConfig {
    if (!isRecord(value)) throw new HttpError(400, 'Format pengaturan login tidak valid.');

    const postmanRelPath = assertCollectionPath(value.postmanRelPath);
    const requestKey = textOf(value.requestKey, 100);
    if (!REQUEST_KEY_RE.test(requestKey)) throw new HttpError(400, 'Request login belum dipilih.');
    const requestName = textOf(value.requestName, 200);
    if (requestName === '') throw new HttpError(400, 'Nama request login kosong.');

    const identity = sanitizeLoginInput(value.identity, 'Identitas', false);
    const password = sanitizeLoginInput(value.password, 'Password', true);
    const maps = sanitizeMaps(value.maps);

    const accounts = sanitizeAccounts(value.accounts, identity.field !== '');
    // Akun pertama yang memakai request bawaan dicerminkan ke identity.envVar dan password.envVar
    // supaya bentuk lama tetap terbaca. Bila semua akun khusus, isian yang dikirim client dipertahankan.
    const mirror = accounts.find((a) => a.requestKey === undefined);

    return {
        postmanRelPath,
        requestKey,
        requestName,
        identity: mirror && identity.field !== '' ? { field: identity.field, envVar: mirror.identityVar } : identity,
        password: mirror ? { field: password.field, envVar: mirror.passwordVar } : password,
        maps,
        accounts,
    };
}

// ---------- Berkas env per tab ----------

function parseStore(text: string): EnvStore {
    const data: unknown = JSON.parse(text);

    // Format lama: satu array variabel untuk semua. Dibaca sebagai env Local.
    if (Array.isArray(data)) return { envs: { local: sanitizeEnvVars(data) }, login: null };

    if (isRecord(data) && isRecord(data.envs)) {
        const envs: EnvStore['envs'] = {};
        for (const name of ENV_NAMES) {
            const list = data.envs[name];
            if (list !== undefined) envs[name] = sanitizeEnvVars(list);
        }
        let login: PostmanLoginConfig | null = null;
        if (data.login) {
            try {
                login = sanitizeLoginConfig(data.login);
            } catch {
                login = null;
            }
        }
        return { envs, login };
    }
    throw new Error('Format env tidak dikenal.');
}

async function readStore(tabId: string): Promise<EnvStore> {
    let text = await readFileOrNull(envFileOf(tabId));
    // Env lama (satu untuk semua project) hanya diwariskan ke tab utama, selama berkas barunya belum ada.
    if (text === null && tabId === MAIN_TAB_ID) text = await readFileOrNull(LEGACY_ENV_FILE);
    if (text === null) return { envs: {}, login: null };
    try {
        return parseStore(text);
    } catch {
        throw new HttpError(
            500,
            'Berkas env Postman tab ini rusak. Hapus berkasnya di folder postman-env atau simpan ulang env dari halaman Postman.',
        );
    }
}

/** Untuk menulis: berkas rusak diganti dengan yang baru supaya bisa diperbaiki dengan menyimpan ulang. */
async function readStoreForWrite(tabId: string): Promise<EnvStore> {
    try {
        return await readStore(tabId);
    } catch (err: unknown) {
        if (err instanceof HttpError && err.status === 500) return { envs: {}, login: null };
        throw err;
    }
}

async function writeStore(tabId: string, store: EnvStore): Promise<void> {
    await fs.mkdir(ENV_DIR, { recursive: true });
    const data = { version: 2, envs: store.envs, login: store.login };
    await fs.writeFile(envFileOf(tabId), `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
}

/** Env yang belum pernah disimpan: Production diisi dari nama variabel Local dengan nilai kosong. */
function envOf(store: EnvStore, name: PostmanEnvName): PostmanEnvVar[] {
    const own = store.envs[name];
    if (own) return own;
    if (name === 'local') return [];
    return (store.envs.local ?? []).map((v) => ({ key: v.key, value: '', secret: v.secret, enabled: v.enabled }));
}

/** Env milik satu tab project (bawaan: tab aktif, env local). */
export async function readEnvVars(tabId?: string, envName: PostmanEnvName = 'local'): Promise<PostmanEnvVar[]> {
    const id = await resolveTab(tabId);
    return envOf(await readStore(id), envName);
}

export async function writeEnvVars(
    vars: PostmanEnvVar[],
    tabId?: string,
    envName: PostmanEnvName = 'local',
): Promise<void> {
    const id = await resolveTab(tabId);
    const store = await readStoreForWrite(id);
    store.envs[envName] = vars;
    await writeStore(id, store);
}

/**
 * Perbarui/tambah variabel hasil script atau login. Variabel baru ditaruh di atas.
 * Mengembalikan nama variabel yang diterima (nama tidak valid dilewati).
 */
export async function upsertEnvVars(
    changes: Record<string, string>,
    tabId?: string,
    envName: PostmanEnvName = 'local',
): Promise<string[]> {
    const id = await resolveTab(tabId);
    const current = await readEnvVars(id, envName);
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

    if (accepted.length > 0) await writeEnvVars([...fresh, ...current].slice(0, MAX_VARS), id, envName);
    return accepted;
}

/** Pengaturan login tab ini (null bila belum dibuat). */
export async function readLoginConfig(tabId?: string): Promise<PostmanLoginConfig | null> {
    const id = await resolveTab(tabId);
    return (await readStore(id)).login;
}

export async function writeLoginConfig(login: PostmanLoginConfig | null, tabId?: string): Promise<void> {
    const id = await resolveTab(tabId);
    const store = await readStoreForWrite(id);
    store.login = login;
    await writeStore(id, store);
}

/**
 * Nilai bawaan dari Pengaturan bot (hanya bila `withDefaults`, yaitu env Local),
 * ditimpa env yang aktif dan tidak kosong.
 */
export function mergeWithConfig(config: BotConfig, saved: PostmanEnvVar[], withDefaults = true): PostmanEnvVar[] {
    const map = new Map<string, PostmanEnvVar>();
    if (withDefaults) {
        const defaults: PostmanEnvVar[] = [
            { key: 'baseUrl', value: config.baseUrl, secret: false, enabled: true },
            { key: 'frontendUrl', value: config.feUrl, secret: false, enabled: true },
            { key: 'token', value: config.tokenPlayer, secret: true, enabled: true },
            { key: 'tokenAdmin', value: config.tokenAdmin, secret: true, enabled: true },
        ];
        for (const d of defaults) if (d.value) map.set(d.key, d);
    }
    for (const v of saved) if (v.enabled && v.value !== '') map.set(v.key, v);
    return [...map.values()];
}

import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { HttpError } from './response';
import { resolveInside } from './safePath';
import type {
    PostmanBodyMode,
    PostmanEnvVar,
    PostmanField,
    PostmanFolderInfo,
    PostmanHeader,
    PostmanOverride,
    PostmanRequestInfo,
} from './types';

export const UPLOAD_DIR = '.bot-uploads';
/** Awalan id item di salinan sementara yang dijalankan Newman (untuk memetakan hasil ke request). */
export const ITEM_ID_PREFIX = 'bot:';

const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);
/** Method yang boleh dipilih di editor (sama dengan aksi add-request). */
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const MODES = new Set<string>(['formdata', 'urlencoded', 'raw']);
const MAX_FIELDS = 100;
const MAX_URL = 2000;
const MAX_HEADERS = 50;
const MAX_HEADER_KEY = 200;
const MAX_HEADER_VALUE = 4000;
const KEY_PATTERN = /^\d+(\/\d+)*$/;

interface RawField {
    key?: string;
    value?: string;
    type?: string;
    src?: string | string[] | null;
    disabled?: boolean;
}
interface RawHeader {
    key?: string;
    value?: string;
    type?: string;
    disabled?: boolean;
    [k: string]: unknown;
}
interface RawBody {
    mode?: string;
    raw?: string;
    formdata?: RawField[];
    urlencoded?: RawField[];
    [k: string]: unknown;
}
interface RawRequest {
    method?: string;
    header?: RawHeader[] | string;
    body?: RawBody;
    url?: { raw?: string } | string;
    [k: string]: unknown;
}
interface RawItem {
    name?: string;
    item?: RawItem[];
    request?: RawRequest;
    [k: string]: unknown;
}
interface RawVariable {
    key?: string;
    value?: unknown;
    [k: string]: unknown;
}
export interface RawCollection {
    item?: RawItem[];
    variable?: RawVariable[];
    [k: string]: unknown;
}
interface Entry {
    item: RawItem;
    key: string;
    folderKey: string;
    folder: string;
}

// ---------- Baca / validasi ----------

export function assertCollectionPath(value: unknown): string {
    const ok =
        typeof value === 'string' &&
        value.endsWith('.json') &&
        (value.startsWith('postman/') || value.endsWith('.postman_collection.json'));
    if (!ok) throw new HttpError(400, 'Path koleksi Postman tidak valid.');
    return value;
}

export async function readCollection(repoBe: string, relPath: string): Promise<RawCollection> {
    const full = resolveInside(repoBe, relPath);
    let text: string;
    try {
        text = await fs.readFile(full, 'utf-8');
    } catch {
        throw new HttpError(404, 'File koleksi belum ada di repo BE. Terapkan atau impor dulu.');
    }
    try {
        return JSON.parse(text) as RawCollection;
    } catch {
        throw new HttpError(400, 'Isi koleksi bukan JSON yang valid.');
    }
}

/** URL endpoint dari client: undefined = tidak diubah; selain itu harus satu baris dan tidak kosong. */
function parseUrl(value: unknown): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'string') throw new HttpError(400, 'URL endpoint tidak valid.');
    const url = value.trim();
    if (url === '') throw new HttpError(400, 'URL endpoint tidak boleh kosong.');
    if (url.length > MAX_URL || /[\r\n]/.test(url)) {
        throw new HttpError(400, 'URL endpoint terlalu panjang atau berisi baris baru.');
    }
    return url;
}

/** Method dari client: undefined = tidak diubah; selain itu harus GET, POST, PUT, PATCH, atau DELETE. */
function parseMethod(value: unknown): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'string') throw new HttpError(400, 'Method request tidak valid.');
    const method = value.trim().toUpperCase();
    if (!ALLOWED_METHODS.has(method)) {
        throw new HttpError(400, 'Method harus GET, POST, PUT, PATCH, atau DELETE.');
    }
    return method;
}

/**
 * Header dari client: undefined = tidak diubah. Baris tanpa nama dibuang.
 * Nama dan nilai harus satu baris, dan nama tidak boleh berisi ":".
 */
export function parseHeaders(value: unknown): PostmanHeader[] | undefined {
    if (value === undefined || value === null) return undefined;
    if (!Array.isArray(value) || value.length > MAX_HEADERS) throw new HttpError(400, 'Format header tidak valid.');

    const out: PostmanHeader[] = [];
    for (const entry of value) {
        const h = entry as Partial<PostmanHeader> | null;
        const key = typeof h?.key === 'string' ? h.key.trim() : '';
        if (key === '') continue;
        const val = typeof h?.value === 'string' ? h.value.trim() : '';
        if (key.length > MAX_HEADER_KEY || /[\r\n:]/.test(key)) {
            throw new HttpError(400, `Nama header "${key.slice(0, 40)}" tidak valid.`);
        }
        if (val.length > MAX_HEADER_VALUE || /[\r\n]/.test(val)) {
            throw new HttpError(400, `Nilai header "${key}" terlalu panjang atau berisi baris baru.`);
        }
        out.push({ key, value: val, enabled: h?.enabled !== false });
    }
    return out;
}

export function parseOverrides(value: unknown): PostmanOverride[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) throw new HttpError(400, 'Format override tidak valid.');

    return value.map((entry: unknown): PostmanOverride => {
        const o = entry as Partial<PostmanOverride>;
        if (typeof o.key !== 'string' || typeof o.mode !== 'string' || !MODES.has(o.mode)) {
            throw new HttpError(400, 'Override tidak valid: key atau mode salah.');
        }
        const fields = Array.isArray(o.fields) ? o.fields.slice(0, MAX_FIELDS) : [];
        const url = parseUrl(o.url);
        const headers = parseHeaders(o.headers);
        const method = parseMethod(o.method);
        return {
            key: o.key,
            mode: o.mode,
            raw: typeof o.raw === 'string' ? o.raw : '',
            fields: fields.map(
                (f): PostmanField => ({
                    key: String(f.key ?? ''),
                    kind: f.kind === 'file' ? 'file' : 'text',
                    value: String(f.value ?? ''),
                    filePath: String(f.filePath ?? ''),
                    fileName: String(f.fileName ?? ''),
                    enabled: f.enabled !== false,
                    needsUpload: false,
                }),
            ),
            ...(url !== undefined ? { url } : {}),
            ...(headers !== undefined ? { headers } : {}),
            ...(method !== undefined ? { method } : {}),
        };
    });
}

// ---------- Daftar request ----------

function collect(items: RawItem[] | undefined, trail: number[], folders: string[], out: Entry[]): void {
    items?.forEach((item, idx) => {
        const nextTrail = [...trail, idx];
        if (item.request) {
            out.push({
                item,
                key: nextTrail.join('/'),
                folderKey: trail.join('/'),
                folder: folders.join(' / '),
            });
        } else {
            collect(item.item, nextTrail, [...folders, item.name ?? `Folder ${idx + 1}`], out);
        }
    });
}

function collectFolders(items: RawItem[] | undefined, trail: number[], names: string[], out: PostmanFolderInfo[]): void {
    items?.forEach((item, idx) => {
        if (item.request) return;
        const nextTrail = [...trail, idx];
        const name = item.name ?? `Folder ${idx + 1}`;
        const nextNames = [...names, name];
        out.push({ key: nextTrail.join('/'), name, path: nextNames.join(' / ') });
        collectFolders(item.item, nextTrail, nextNames, out);
    });
}

/** Semua folder di collection (termasuk yang kosong), sesuai urutan di file. */
export function listFolders(collection: RawCollection): PostmanFolderInfo[] {
    const out: PostmanFolderInfo[] = [];
    collectFolders(collection.item, [], [], out);
    return out;
}

function findItem(collection: RawCollection, key: string): RawItem | undefined {
    let list = collection.item;
    let current: RawItem | undefined;
    for (const part of key.split('/')) {
        const idx = Number(part);
        if (!Number.isInteger(idx) || idx < 0) return undefined;
        current = list?.[idx];
        list = current?.item;
    }
    return current;
}

const srcOf = (f: RawField): string => (Array.isArray(f.src) ? f.src[0] : f.src) ?? '';

/** Postman menyimpan path Windows sebagai "/C:/Users/...". */
const localSrc = (src: string): string => (/^\/[A-Za-z]:/.test(src) ? src.slice(1) : src);

async function isReadable(src: string): Promise<boolean> {
    if (!src || src.startsWith('postman-cloud:')) return false;
    try {
        await fs.access(localSrc(src));
        return true;
    } catch {
        return false;
    }
}

function modeOf(body: RawBody | undefined): PostmanBodyMode {
    if (body?.mode === 'urlencoded') return 'urlencoded';
    if (body?.mode === 'raw') return 'raw';
    return 'formdata';
}

function headersOf(request: RawRequest): PostmanHeader[] {
    if (!Array.isArray(request.header)) return [];
    return request.header.map(
        (h): PostmanHeader => ({
            key: String(h.key ?? ''),
            value: String(h.value ?? ''),
            enabled: !h.disabled,
        }),
    );
}

async function toInfo({ item, key, folderKey, folder }: Entry): Promise<PostmanRequestInfo> {
    const request = item.request as RawRequest;
    const method = (request.method ?? 'GET').toUpperCase();
    const body = request.body;
    const mode = modeOf(body);
    const rawFields = mode === 'formdata' ? body?.formdata : mode === 'urlencoded' ? body?.urlencoded : undefined;

    const fields = await Promise.all(
        (rawFields ?? []).map(async (f): Promise<PostmanField> => {
            const isFile = mode === 'formdata' && f.type === 'file';
            const src = isFile ? srcOf(f) : '';
            return {
                key: f.key ?? '',
                kind: isFile ? 'file' : 'text',
                value: isFile ? '' : (f.value ?? ''),
                filePath: '',
                fileName: src ? path.basename(src.replace(/\\/g, '/')) : '',
                enabled: !f.disabled,
                needsUpload: isFile ? !(await isReadable(src)) : false,
            };
        }),
    );

    return {
        key,
        folderKey,
        folder,
        name: item.name ?? 'Request',
        method,
        url: typeof request.url === 'string' ? request.url : (request.url?.raw ?? ''),
        editable: BODY_METHODS.has(method),
        mode,
        fields,
        raw: mode === 'raw' ? (body?.raw ?? '') : '',
        headers: headersOf(request),
    };
}

/** Semua request di collection (semua metode), sesuai urutan di file. */
export async function listRequests(collection: RawCollection): Promise<PostmanRequestInfo[]> {
    const entries: Entry[] = [];
    collect(collection.item, [], [], entries);
    return Promise.all(entries.map(toInfo));
}

// ---------- Terapkan override ----------

async function resolveUpload(repoBe: string, rel: string): Promise<string> {
    const uploads = resolveInside(repoBe, UPLOAD_DIR);
    const full = resolveInside(repoBe, rel);
    if (!full.startsWith(uploads + path.sep)) throw new HttpError(400, `File unggahan tidak valid: ${rel}`);
    try {
        await fs.access(full);
    } catch {
        throw new HttpError(400, `File unggahan tidak ditemukan: ${rel}`);
    }
    return full;
}

async function originalFileSrc(orig: RawBody | undefined, key: string): Promise<string> {
    const found = orig?.formdata?.find((f) => f.key === key && f.type === 'file');
    const src = found ? srcOf(found) : '';
    return (await isReadable(src)) ? localSrc(src) : '';
}

async function buildBody(
    orig: RawBody | undefined,
    ov: PostmanOverride,
    repoBe: string,
    requestName: string,
): Promise<RawBody> {
    if (ov.mode === 'raw') return { ...orig, mode: 'raw', raw: ov.raw };

    const active = ov.fields.filter((f) => f.key.trim() !== '');

    if (ov.mode === 'urlencoded') {
        return {
            mode: 'urlencoded',
            urlencoded: active.map((f) => ({ key: f.key, value: f.value, type: 'text', disabled: !f.enabled })),
        };
    }

    const formdata: RawField[] = [];
    for (const f of active) {
        if (f.kind === 'text') {
            formdata.push({ key: f.key, value: f.value, type: 'text', disabled: !f.enabled });
            continue;
        }
        const src = f.filePath ? await resolveUpload(repoBe, f.filePath) : await originalFileSrc(orig, f.key);
        if (!src) {
            if (f.enabled) throw new HttpError(400, `Field file "${f.key}" di "${requestName}" belum diunggah.`);
            continue;
        }
        formdata.push({ key: f.key, type: 'file', src, disabled: !f.enabled });
    }
    return { mode: 'formdata', formdata };
}

/**
 * Tulis daftar header baru. Properti tambahan header lama (mis. deskripsi) dipertahankan
 * bila namanya sama (tanpa membedakan huruf besar kecil).
 */
function buildHeaders(orig: RawRequest['header'], list: PostmanHeader[]): RawHeader[] {
    const prior = Array.isArray(orig) ? orig : [];
    const used = new Set<number>();
    return list.map((h): RawHeader => {
        const idx = prior.findIndex((p, i) => !used.has(i) && (p.key ?? '').toLowerCase() === h.key.toLowerCase());
        let base: RawHeader = {};
        if (idx >= 0) {
            used.add(idx);
            base = prior[idx] ?? {};
        }
        return { ...base, key: h.key, value: h.value, type: 'text', disabled: !h.enabled };
    });
}

async function applyOverrides(collection: RawCollection, overrides: PostmanOverride[], repoBe: string): Promise<void> {
    for (const ov of overrides) {
        const item = findItem(collection, ov.key);
        if (!item?.request) throw new HttpError(400, `Request tidak ditemukan di koleksi: ${ov.key}`);

        // Method diganti lebih dulu supaya aturan body di bawah memakai method yang baru.
        if (ov.method !== undefined) item.request.method = ov.method;

        // URL ditulis sebagai teks utuh; Postman dan Newman mengurainya sendiri saat dibuka.
        if (ov.url !== undefined) item.request.url = ov.url;

        // Header berlaku untuk semua metode; tidak dikirim = header di collection dibiarkan.
        if (ov.headers !== undefined) item.request.header = buildHeaders(item.request.header, ov.headers);

        // Body hanya diubah untuk metode yang memang punya body: GET dan sejenisnya dibiarkan.
        const method = (item.request.method ?? 'GET').toUpperCase();
        if (BODY_METHODS.has(method)) {
            item.request.body = await buildBody(item.request.body, ov, repoBe, item.name ?? ov.key);
        }
    }
}

export async function loadWithOverrides(
    repoBe: string,
    relPath: string,
    overrides: PostmanOverride[],
): Promise<RawCollection> {
    const collection = await readCollection(repoBe, relPath);
    await applyOverrides(collection, overrides, repoBe);
    return collection;
}

// ---------- Siapkan run (seluruh collection atau satu folder/request) ----------

function tagItems(items: RawItem[] | undefined, trail: number[], keys: string[]): void {
    items?.forEach((item, idx) => {
        const nextTrail = [...trail, idx];
        if (item.request) {
            const key = nextTrail.join('/');
            item.id = `${ITEM_ID_PREFIX}${key}`;
            keys.push(key);
        } else {
            tagItems(item.item, nextTrail, keys);
        }
    });
}

/** Sisakan hanya jalur ke target; folder induk (beserta script-nya) tetap ikut. */
function keepOnly(items: RawItem[] | undefined, indexes: number[]): RawItem[] {
    const head = indexes[0];
    const node = head === undefined ? undefined : items?.[head];
    if (!node) throw new HttpError(400, 'Target run tidak ditemukan di collection.');
    const rest = indexes.slice(1);
    return [rest.length > 0 ? { ...node, item: keepOnly(node.item, rest) } : node];
}

/**
 * Beri id pada tiap request lalu (opsional) pangkas ke satu folder/request.
 * Mengubah objek yang diberikan: pakai hanya pada salinan hasil baca file.
 */
export function prepareRun(
    collection: RawCollection,
    targetKey?: string,
): { collection: RawCollection; keys: string[] } {
    const keys: string[] = [];
    tagItems(collection.item, [], keys);
    if (!targetKey) return { collection, keys };

    if (!KEY_PATTERN.test(targetKey)) throw new HttpError(400, 'Target run tidak valid.');
    const indexes = targetKey.split('/').map(Number);
    return {
        collection: { ...collection, item: keepOnly(collection.item, indexes) },
        keys: keys.filter((k) => k === targetKey || k.startsWith(`${targetKey}/`)),
    };
}

// ---------- Variabel & environment ----------

/**
 * Pasang nilai env sebagai variabel collection (bukan environment), supaya
 * pm.collectionVariables.set() di script tetap bisa mengubahnya saat run.
 */
export function injectVariables(collection: RawCollection, vars: PostmanEnvVar[]): void {
    const list = Array.isArray(collection.variable) ? collection.variable : [];
    for (const v of vars) {
        const matches = list.filter((x) => x.key === v.key);
        if (matches.length === 0) list.push({ key: v.key, value: v.value });
        else matches.forEach((x) => (x.value = v.value));
    }
    collection.variable = list;
}

export function buildEnvironment(vars: PostmanEnvVar[], includeSecrets: boolean) {
    return {
        id: randomUUID(),
        name: 'Media Pixel (bot)',
        values: vars.map((v) => ({
            key: v.key,
            value: v.secret && !includeSecrets ? '' : v.value,
            type: v.secret ? 'secret' : 'default',
            enabled: true,
        })),
        _postman_variable_scope: 'environment',
    };
}

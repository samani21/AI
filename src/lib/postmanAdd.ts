import fs from 'fs/promises';
import { assertCollectionPath, readCollection } from './postmanCollection';
import { HttpError } from './response';
import { resolveInside } from './safePath';

const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);
const KEY_PATTERN = /^\d+(\/\d+)*$/;
const MAX_NAME = 200;
const MAX_URL = 2000;
const MAX_RAW = 200_000;

interface Node {
    name?: string;
    item?: Node[];
    request?: { method?: string; [k: string]: unknown };
    [k: string]: unknown;
}

export interface AddRequestInput {
    postmanRelPath: unknown;
    folderKey: unknown;
    name: unknown;
    method: unknown;
    url: unknown;
    raw: unknown;
}

export interface AddRequestResult {
    /** Path relatif repo dari collection yang ditulis. */
    path: string;
    /** Key request baru, dipakai client untuk langsung memilihnya. */
    requestKey: string;
    message: string;
}

/** Teks satu baris: wajib berisi, dibatasi panjangnya. */
function oneLine(value: unknown, label: string, max: number): string {
    if (typeof value !== 'string') throw new HttpError(400, `${label} tidak valid.`);
    const text = value.trim();
    if (text === '') throw new HttpError(400, `${label} tidak boleh kosong.`);
    if (text.length > max || /[\r\n]/.test(text)) {
        throw new HttpError(400, `${label} terlalu panjang atau berisi baris baru.`);
    }
    return text;
}

/** Cari folder lewat key bertingkat (mis. "2/0"); target harus folder, bukan request. */
function findFolder(root: Node[] | undefined, key: string): Node {
    let list = root;
    let node: Node | undefined;
    for (const part of key.split('/')) {
        node = list?.[Number(part)];
        if (!node) throw new HttpError(404, 'Folder tujuan tidak ditemukan di collection.');
        list = node.item;
    }
    if (!node || node.request) throw new HttpError(400, 'Tujuan bukan folder.');
    return node;
}

/** Tulis request baru di akhir folder, sehingga key request yang sudah ada tidak bergeser. */
export async function addRequest(repoBe: string, input: AddRequestInput): Promise<AddRequestResult> {
    if (!repoBe) throw new HttpError(400, 'Path repo BE belum diisi di Pengaturan.');
    const rel = assertCollectionPath(input.postmanRelPath);

    if (typeof input.folderKey !== 'string' || !KEY_PATTERN.test(input.folderKey)) {
        throw new HttpError(400, 'Folder tujuan tidak valid.');
    }
    const folderKey = input.folderKey;
    const name = oneLine(input.name, 'Nama request', MAX_NAME);
    const method = oneLine(input.method, 'Metode', 10).toUpperCase();
    if (!METHODS.has(method)) throw new HttpError(400, 'Metode harus GET, POST, PUT, PATCH, atau DELETE.');
    const url = oneLine(input.url, 'URL endpoint', MAX_URL);
    const raw = typeof input.raw === 'string' ? input.raw : '';
    if (raw.length > MAX_RAW) throw new HttpError(400, 'Body terlalu panjang.');

    const collection = await readCollection(repoBe, rel);
    const folder = findFolder(collection.item as unknown as Node[] | undefined, folderKey);
    const list = folder.item ?? [];

    const same = list.some(
        (n) =>
            n.request !== undefined &&
            (n.name ?? '').trim().toLowerCase() === name.toLowerCase() &&
            (n.request.method ?? 'GET').toUpperCase() === method,
    );
    if (same) throw new HttpError(409, `Request ${method} "${name}" sudah ada di folder ini.`);

    const hasBody = BODY_METHODS.has(method);
    list.push({
        name,
        request: {
            method,
            header: hasBody ? [{ key: 'Content-Type', value: 'application/json', type: 'text' }] : [],
            url,
            ...(hasBody ? { body: { mode: 'raw', raw, options: { raw: { language: 'json' } } } } : {}),
        },
    });
    folder.item = list;

    await fs.writeFile(resolveInside(repoBe, rel), `${JSON.stringify(collection, null, 2)}\n`, 'utf-8');

    return {
        path: rel,
        requestKey: `${folderKey}/${list.length - 1}`,
        message: `Request ${method} "${name}" ditambahkan ke ${rel}.`,
    };
}

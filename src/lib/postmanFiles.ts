import fs from 'fs/promises';
import path from 'path';
import { HttpError } from './response';
import { resolveInside } from './safePath';

const COLLECTION_DIR = 'postman';
const SUFFIX = '.postman_collection.json';
const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

function assertRepo(repoBe: string): void {
    if (!repoBe) throw new HttpError(400, 'Path repo BE belum diisi di Pengaturan.');
}

/** Daftar collection di <repoBe>/postman/ (path relatif repo). */
export async function listCollectionFiles(repoBe: string): Promise<string[]> {
    assertRepo(repoBe);
    const dir = resolveInside(repoBe, COLLECTION_DIR);
    let names: string[];
    try {
        names = await fs.readdir(dir);
    } catch (err: unknown) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw err;
    }
    return names
        .filter((n) => n.toLowerCase().endsWith(SUFFIX))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((n) => `${COLLECTION_DIR}/${n}`);
}

function safeFileName(raw: string): string {
    const base = path.basename(raw.replace(/\\/g, '/'));
    const stem = base
        .replace(/\.json$/i, '')
        .replace(/\.postman_collection$/i, '')
        .replace(/[^\w.\- ]+/g, '_')
        .trim()
        .slice(0, 80);
    return `${stem || 'collection'}${SUFFIX}`;
}

interface CollectionShape {
    info?: { name?: unknown };
    item?: unknown;
}

function asCollection(data: unknown): CollectionShape {
    if (Array.isArray(data) || (data && typeof data === 'object' && 'values' in data)) {
        throw new HttpError(400, 'Ini tampaknya variabel atau environment, bukan collection. Impor lewat panel Env Postman.');
    }
    const c = data as CollectionShape | null;
    if (!c || typeof c !== 'object' || !Array.isArray(c.item)) {
        throw new HttpError(400, 'Bukan collection Postman (properti "item" tidak ditemukan).');
    }
    return c;
}

/** Simpan collection ke <repoBe>/postman/. Mengembalikan path relatif repo. */
export async function importCollection(
    repoBe: string,
    text: string,
    fileName: string,
    overwrite: boolean,
): Promise<string> {
    assertRepo(repoBe);
    if (Buffer.byteLength(text, 'utf-8') > MAX_IMPORT_BYTES) throw new HttpError(400, 'File terlalu besar (maks 20 MB).');

    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new HttpError(400, 'Isi bukan JSON yang valid.');
    }
    const collection = asCollection(data);

    const infoName = typeof collection.info?.name === 'string' ? collection.info.name : '';
    const rel = `${COLLECTION_DIR}/${safeFileName(fileName.trim() || infoName)}`;
    const full = resolveInside(repoBe, rel);

    const exists = await fs.access(full).then(
        () => true,
        () => false,
    );
    if (exists && !overwrite) {
        throw new HttpError(409, `File ${rel} sudah ada. Centang "Timpa bila sudah ada" lalu impor lagi.`);
    }

    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
    return rel;
}
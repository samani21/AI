import fs from 'fs/promises';
import path from 'path';
import {
    adoptRootRequests,
    countRequests,
    folderNameFromFile,
    mergeCollections,
    numberFolders,
    wrapRootRequests,
    type MergeCollection,
} from './postmanMerge';
import { HttpError } from './response';
import { resolveInside } from './safePath';

const COLLECTION_DIR = 'postman';
const SUFFIX = '.postman_collection.json';
const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

export interface ImportResult {
    /** Path relatif repo dari collection yang ditulis. */
    path: string;
    mode: 'created' | 'merged';
    added: number;
    updated: number;
    message: string;
}

interface Target {
    rel: string;
    data: MergeCollection;
}

function assertRepo(repoBe: string): void {
    if (!repoBe) throw new HttpError(400, 'Path repo BE belum diisi di Pengaturan.');
}

const exists = (full: string): Promise<boolean> =>
    fs.access(full).then(
        () => true,
        () => false,
    );

async function writeJson(repoBe: string, rel: string, data: unknown): Promise<void> {
    const full = resolveInside(repoBe, rel);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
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

/** Baca dan periksa teks collection yang masuk. */
function parseIncoming(text: string): { data: MergeCollection; name: string } {
    if (Buffer.byteLength(text, 'utf-8') > MAX_IMPORT_BYTES) throw new HttpError(400, 'File terlalu besar (maks 20 MB).');

    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw new HttpError(400, 'Isi bukan JSON yang valid.');
    }
    const shape = asCollection(parsed);
    return { data: parsed as MergeCollection, name: typeof shape.info?.name === 'string' ? shape.info.name : '' };
}

/** Collection yang sudah ada di repo; null bila tidak bisa dibaca atau bukan collection. */
async function readExisting(repoBe: string, rel: string): Promise<MergeCollection | null> {
    try {
        const parsed: unknown = JSON.parse(await fs.readFile(resolveInside(repoBe, rel), 'utf-8'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            if (Array.isArray((parsed as CollectionShape).item)) return parsed as MergeCollection;
        }
        return null;
    } catch {
        return null;
    }
}

/** Collection tujuan: yang `info.name`-nya sama, bila tidak ada maka yang pertama di folder postman/. */
async function pickTarget(repoBe: string, incomingName: string): Promise<Target | null> {
    const wanted = incomingName.trim().toLowerCase();
    let first: Target | null = null;
    for (const rel of await listCollectionFiles(repoBe)) {
        const data = await readExisting(repoBe, rel);
        if (!data) continue;
        const name = typeof data.info?.name === 'string' ? data.info.name.trim().toLowerCase() : '';
        if (wanted !== '' && name === wanted) return { rel, data };
        if (!first) first = { rel, data };
    }
    return first;
}

/**
 * Gabungkan collection yang masuk ke collection yang sudah ada di <repoBe>/postman/.
 * Collection tanpa folder dibungkus dalam satu folder bernama sesuai nama berkas.
 * Bila belum ada collection sama sekali, dibuat berkas baru. Folder tingkat atas dinomori.
 */
export async function mergeCollectionFile(repoBe: string, text: string, fileName: string): Promise<ImportResult> {
    assertRepo(repoBe);
    const { data, name } = parseIncoming(text);
    const folderName = folderNameFromFile(fileName) || name || 'Collection';
    const wrapped = wrapRootRequests(data, folderName);
    const target = await pickTarget(repoBe, name);

    if (!target) {
        const rel = `${COLLECTION_DIR}/${safeFileName(fileName.trim() || name)}`;
        if (await exists(resolveInside(repoBe, rel))) {
            throw new HttpError(409, `Berkas ${rel} sudah ada tetapi bukan collection yang bisa dibaca. Periksa atau hapus dulu.`);
        }
        numberFolders(data);
        await writeJson(repoBe, rel, data);
        const added = countRequests(data.item);
        return { path: rel, mode: 'created', added, updated: 0, message: `Collection baru dibuat di ${rel} (${added} request).` };
    }

    // Request lama yang terlanjur masuk ke akar dipindahkan ke folder baru, dihitung sebagai diperbarui.
    const moved = wrapped ? adoptRootRequests(target.data, wrapped) : 0;
    const stats = mergeCollections(target.data, data);
    numberFolders(target.data);
    await writeJson(repoBe, target.rel, target.data);

    const added = Math.max(0, stats.added - moved);
    const updated = stats.updated + moved;
    const folderNote = wrapped ? ` ke folder "${folderName}"` : '';
    return {
        path: target.rel,
        mode: 'merged',
        added,
        updated,
        message: `Digabung ke ${target.rel}${folderNote}: ${added} request baru, ${updated} diperbarui.`,
    };
}

/** Simpan collection sebagai berkas sendiri di <repoBe>/postman/, tanpa digabung. Mengembalikan path relatif repo. */
export async function importCollection(
    repoBe: string,
    text: string,
    fileName: string,
    overwrite: boolean,
): Promise<string> {
    assertRepo(repoBe);
    const { data, name } = parseIncoming(text);

    const rel = `${COLLECTION_DIR}/${safeFileName(fileName.trim() || name)}`;
    if ((await exists(resolveInside(repoBe, rel))) && !overwrite) {
        throw new HttpError(409, `File ${rel} sudah ada. Centang "Tulis sebagai berkas sendiri" lalu impor lagi.`);
    }

    await writeJson(repoBe, rel, data);
    return rel;
}

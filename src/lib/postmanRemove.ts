import fs from 'fs/promises';
import { assertCollectionPath, readCollection } from './postmanCollection';
import { HttpError } from './response';
import { resolveInside } from './safePath';

const KEY_PATTERN = /^\d+(\/\d+)*$/;

interface Node {
    name?: string;
    item?: Node[];
    request?: { method?: string; [k: string]: unknown };
    [k: string]: unknown;
}

export interface RemoveRequestInput {
    postmanRelPath: unknown;
    requestKey: unknown;
}

export interface RemoveRequestResult {
    /** Path relatif repo dari collection yang ditulis. */
    path: string;
    message: string;
}

/** Hapus satu request lewat key bertingkat (mis. "2/0/3"). Key request lain di folder yang sama bergeser. */
export async function removeRequest(repoBe: string, input: RemoveRequestInput): Promise<RemoveRequestResult> {
    if (!repoBe) throw new HttpError(400, 'Path repo BE belum diisi di Pengaturan.');
    const rel = assertCollectionPath(input.postmanRelPath);

    if (typeof input.requestKey !== 'string' || !KEY_PATTERN.test(input.requestKey)) {
        throw new HttpError(400, 'Key request tidak valid.');
    }
    const parts = input.requestKey.split('/').map(Number);
    const index = parts.at(-1);
    if (index === undefined) throw new HttpError(400, 'Key request tidak valid.');

    const collection = await readCollection(repoBe, rel);

    let list = collection.item as unknown as Node[] | undefined;
    for (const part of parts.slice(0, -1)) {
        list = list?.[part]?.item;
    }
    const node = list?.[index];
    if (!list || !node) throw new HttpError(404, 'Request tidak ditemukan di collection.');
    if (!node.request) throw new HttpError(400, 'Tujuan bukan request.');

    const method = (node.request.method ?? 'GET').toUpperCase();
    const name = node.name ?? 'Request';
    list.splice(index, 1);

    await fs.writeFile(resolveInside(repoBe, rel), `${JSON.stringify(collection, null, 2)}\n`, 'utf-8');

    return {
        path: rel,
        message: `Request ${method} "${name}" dihapus dari ${rel}.`,
    };
}

import fs from 'fs/promises';
import { findFolder, oneLine, type Node } from './postmanAdd';
import { assertCollectionPath, readCollection } from './postmanCollection';
import { HttpError } from './response';
import { resolveInside } from './safePath';

const KEY_PATTERN = /^\d+(\/\d+)*$/;
const MAX_NAME = 200;

export interface AddFolderInput {
    postmanRelPath: unknown;
    /** Key folder induk; kosong atau tidak ada = akar collection. */
    parentKey: unknown;
    name: unknown;
}

export interface AddFolderResult {
    /** Path relatif repo dari collection yang ditulis. */
    path: string;
    /** Key folder baru. */
    folderKey: string;
    message: string;
}

/** Tulis folder kosong di akhir daftar induknya, sehingga key request dan folder lain tidak bergeser. */
export async function addFolder(repoBe: string, input: AddFolderInput): Promise<AddFolderResult> {
    if (!repoBe) throw new HttpError(400, 'Path repo BE belum diisi di Pengaturan.');
    const rel = assertCollectionPath(input.postmanRelPath);

    const parentKey = typeof input.parentKey === 'string' ? input.parentKey : '';
    if (parentKey !== '' && !KEY_PATTERN.test(parentKey)) throw new HttpError(400, 'Folder induk tidak valid.');
    const name = oneLine(input.name, 'Nama folder', MAX_NAME);

    const collection = await readCollection(repoBe, rel);

    let list: Node[];
    if (parentKey === '') {
        collection.item = collection.item ?? [];
        list = collection.item as unknown as Node[];
    } else {
        const parent = findFolder(collection.item as unknown as Node[] | undefined, parentKey);
        parent.item = parent.item ?? [];
        list = parent.item;
    }

    const same = list.some(
        (n) => n.request === undefined && (n.name ?? '').trim().toLowerCase() === name.toLowerCase(),
    );
    if (same) throw new HttpError(409, `Folder "${name}" sudah ada di tempat ini.`);

    list.push({ name, item: [] });

    await fs.writeFile(resolveInside(repoBe, rel), `${JSON.stringify(collection, null, 2)}\n`, 'utf-8');

    const index = list.length - 1;
    return {
        path: rel,
        folderKey: parentKey === '' ? String(index) : `${parentKey}/${index}`,
        message: `Folder "${name}" ditambahkan ke ${rel}.`,
    };
}

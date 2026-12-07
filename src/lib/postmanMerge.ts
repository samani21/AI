// Murni (tanpa fs): menggabungkan collection Postman baru ke collection yang sudah ada dan menomori folder.

export interface MergeNode {
    name?: unknown;
    item?: MergeNode[];
    request?: unknown;
    [key: string]: unknown;
}

export interface MergeVariable {
    key?: unknown;
    [key: string]: unknown;
}

export interface MergeCollection {
    info?: { name?: unknown; [key: string]: unknown };
    item?: MergeNode[];
    variable?: MergeVariable[];
    event?: unknown;
    auth?: unknown;
    [key: string]: unknown;
}

export interface MergeStats {
    added: number;
    updated: number;
}

/** Awalan nomor di nama folder atau request: "01.", "1 -", "02)", "03_". */
const NUMBER_PREFIX = /^\s*\d{1,3}\s*[.)_-]\s*/;

const nameOf = (node: MergeNode): string => (typeof node.name === 'string' ? node.name : '');

/** Nama tanpa nomor di depannya. */
export const stripNumber = (name: string): string => name.replace(NUMBER_PREFIX, '').trim();

const keyOf = (node: MergeNode): string => stripNumber(nameOf(node)).toLowerCase();

function methodOf(node: MergeNode): string {
    const req = node.request;
    if (typeof req === 'object' && req !== null) {
        const method = (req as { method?: unknown }).method;
        if (typeof method === 'string') return method.toUpperCase();
    }
    return 'GET';
}

export function countRequests(items: MergeNode[] | undefined): number {
    let total = 0;
    for (const node of items ?? []) total += node.request ? 1 : countRequests(node.item);
    return total;
}

/** Nama folder dari nama berkas: "master-banks.postman_collection.json" menjadi "Master Banks". */
export function folderNameFromFile(fileName: string): string {
    const base = fileName.replace(/\\/g, '/').split('/').pop() ?? '';
    return base
        .replace(/\.json$/i, '')
        .replace(/\.postman_collection$/i, '')
        .split(/[-_\s]+/)
        .filter((w) => w !== '')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}

/**
 * Collection tanpa folder tapi berisi request di akar: request dibungkus dalam satu folder bernama `folderName`
 * (collection diubah langsung). Mengembalikan folder itu, atau null bila tidak ada yang dibungkus.
 */
export function wrapRootRequests(collection: MergeCollection, folderName: string): MergeNode | null {
    const items = Array.isArray(collection.item) ? collection.item : [];
    if (items.some((n) => !n.request && Array.isArray(n.item))) return null;
    const requests = items.filter((n) => Boolean(n.request));
    if (requests.length === 0) return null;

    const folder: MergeNode = { name: folderName, item: requests };
    collection.item = [folder, ...items.filter((n) => !n.request)];
    return folder;
}

/**
 * Buang request di akar `existing` yang sama (nama dan metode) dengan request di `folder`, karena
 * versi barunya akan masuk ke folder itu. Mengembalikan jumlah request yang dipindahkan.
 */
export function adoptRootRequests(existing: MergeCollection, folder: MergeNode): number {
    const list = Array.isArray(existing.item) ? existing.item : [];
    const incoming = folder.item ?? [];
    let moved = 0;
    existing.item = list.filter((node) => {
        if (!node.request) return true;
        const duplicate = incoming.some((r) => keyOf(r) === keyOf(node) && methodOf(r) === methodOf(node));
        if (duplicate) moved += 1;
        return !duplicate;
    });
    return moved;
}

function mergeItems(target: MergeNode[], incoming: MergeNode[], stats: MergeStats): void {
    for (const node of incoming) {
        if (node.request) {
            const at = target.findIndex(
                (t) => Boolean(t.request) && keyOf(t) === keyOf(node) && methodOf(t) === methodOf(node),
            );
            if (at >= 0) {
                target[at] = node;
                stats.updated += 1;
            } else {
                target.push(node);
                stats.added += 1;
            }
            continue;
        }

        const children = Array.isArray(node.item) ? node.item : [];
        const folder = target.find((t) => !t.request && Array.isArray(t.item) && keyOf(t) === keyOf(node));
        if (folder) {
            const list = folder.item ?? [];
            folder.item = list;
            mergeItems(list, children, stats);
        } else {
            target.push(node);
            stats.added += countRequests(children);
        }
    }
}

/**
 * Gabungkan `incoming` ke `existing` (existing diubah langsung).
 * Info, script, dan auth collection lama dipertahankan; variabel collection baru ditambah bila belum ada.
 */
export function mergeCollections(existing: MergeCollection, incoming: MergeCollection): MergeStats {
    const stats: MergeStats = { added: 0, updated: 0 };

    const list = Array.isArray(existing.item) ? existing.item : [];
    existing.item = list;
    mergeItems(list, Array.isArray(incoming.item) ? incoming.item : [], stats);

    if (Array.isArray(incoming.variable)) {
        const vars = Array.isArray(existing.variable) ? existing.variable : [];
        for (const v of incoming.variable) {
            if (typeof v.key === 'string' && !vars.some((x) => x.key === v.key)) vars.push(v);
        }
        existing.variable = vars;
    }
    if (existing.event === undefined && incoming.event !== undefined) existing.event = incoming.event;
    if (existing.auth === undefined && incoming.auth !== undefined) existing.auth = incoming.auth;

    return stats;
}

/** Beri nomor urut pada folder tingkat atas: "01. Auth", "02. Product", dst. Request di akar tidak diberi nomor. */
export function numberFolders(collection: MergeCollection): void {
    const items = Array.isArray(collection.item) ? collection.item : [];
    const folders = items.filter((n) => !n.request && Array.isArray(n.item));
    const width = Math.max(2, String(folders.length).length);
    folders.forEach((folder, i) => {
        const base = stripNumber(nameOf(folder)) || `Folder ${i + 1}`;
        folder.name = `${String(i + 1).padStart(width, '0')}. ${base}`;
    });
}

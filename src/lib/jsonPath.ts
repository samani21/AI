const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 6;
const MAX_LEAVES = 80;
const MAX_ARRAY_ITEMS = 5;

export interface JsonLeaf {
    path: string;
    preview: string;
}

/** "data.items[0].id" menjadi ["data", "items", "0", "id"]. */
export function pathSegments(path: string): string[] {
    return path
        .replace(/\[(\d+)\]/g, '.$1')
        .split('.')
        .map((s) => s.trim())
        .filter((s) => s !== '');
}

/** Ambil nilai di path; undefined bila tidak ada. */
export function getByPath(data: unknown, path: string): unknown {
    let current: unknown = data;
    for (const seg of pathSegments(path)) {
        if (Array.isArray(current)) {
            if (!/^\d+$/.test(seg)) return undefined;
            current = current[Number(seg)];
        } else if (typeof current === 'object' && current !== null) {
            if (BLOCKED.has(seg) || !Object.prototype.hasOwnProperty.call(current, seg)) return undefined;
            current = (current as Record<string, unknown>)[seg];
        } else {
            return undefined;
        }
    }
    return current;
}

/** Isi nilai di path (objek bersarang dibuat bila belum ada). Melempar Error bila path tidak aman. */
export function setByPath(target: Record<string, unknown>, path: string, value: string): void {
    const segments = pathSegments(path);
    const last = segments[segments.length - 1];
    if (last === undefined || segments.some((s) => BLOCKED.has(s))) {
        throw new Error(`Nama field tidak valid: ${path}`);
    }

    let current: Record<string, unknown> = target;
    for (const seg of segments.slice(0, -1)) {
        const next = current[seg];
        if (typeof next === 'object' && next !== null) {
            current = next as Record<string, unknown>;
        } else {
            const created: Record<string, unknown> = {};
            current[seg] = created;
            current = created;
        }
    }
    current[last] = value;
}

/** Daftar nilai tunggal (daun) di sebuah JSON, untuk dipilih sebagai sumber token. */
export function flattenLeaves(data: unknown): JsonLeaf[] {
    const out: JsonLeaf[] = [];

    const walk = (value: unknown, path: string, depth: number): void => {
        if (out.length >= MAX_LEAVES) return;
        if (Array.isArray(value)) {
            if (depth >= MAX_DEPTH) return;
            value.slice(0, MAX_ARRAY_ITEMS).forEach((item, i) => walk(item, `${path}[${i}]`, depth + 1));
        } else if (typeof value === 'object' && value !== null) {
            if (depth >= MAX_DEPTH) return;
            for (const [key, child] of Object.entries(value)) {
                walk(child, path === '' ? key : `${path}.${key}`, depth + 1);
            }
        } else if (value !== null && value !== undefined && path !== '') {
            const text = String(value);
            out.push({ path, preview: text.length > 40 ? `${text.slice(0, 40)}...` : text });
        }
    };

    walk(data, '', 0);
    return out;
}

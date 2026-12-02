// Murni (tanpa fs): membandingkan bagian aturan prompt repo dengan template terbaru dan menerapkannya per bagian.
import { joinChunks, normalizeEol, splitChunks, type Chunk } from './promptDoc';
import type { PromptState } from './promptTypes';
import { buildRepoPrompt, type PromptContext } from './repoPrompt';
import type { ApiResponse } from './types';

/**
 * Bagian aturan yang ikut disinkron. Bagian 11 sengaja tidak ada (isinya catatan pengguna),
 * bagian 8 ditulis ulang bot lewat jalur lain, bagian 1 sampai 4, 9, dan CHANGELOG berisi isian manual.
 */
export const SYNC_SECTIONS: readonly string[] = ['5', '6', '6a', '6b', '6c', '7', '10'];

export type SyncStatus = 'sama' | 'beda' | 'belum-ada';

export interface SyncSection {
    id: string;
    title: string;
    status: SyncStatus;
    removed: string[];
    added: string[];
}

export interface PromptSyncResponse extends ApiResponse {
    target?: string;
    repoId?: string;
    project?: string;
    /** Id tab project yang dipakai membaca pengaturan repo. */
    tabId?: string;
    sections?: SyncSection[];
    applied?: string[];
    backupFile?: string | null;
    state?: PromptState;
}

const clean = (s: string): string => normalizeEol(s).trimEnd();

/** Awalan dan akhiran yang sama dibuang; sisanya dianggap selisih. */
function lineDiff(before: string, after: string): { removed: string[]; added: string[] } {
    const a = before.split('\n');
    const b = after.split('\n');
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0;
    while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    return { removed: a.slice(p, a.length - s), added: b.slice(p, b.length - s) };
}

function templateChunks(ctx: PromptContext): Map<string, Chunk> {
    const map = new Map<string, Chunk>();
    for (const c of splitChunks(buildRepoPrompt(ctx))) {
        if (!map.has(c.id)) map.set(c.id, c);
    }
    return map;
}

/** Urutan bagian di prompt: "6" < "6a" < "9b" < "10" < CHANGELOG. */
function orderKey(id: string): number {
    if (id === 'changelog') return Number.POSITIVE_INFINITY;
    const m = /^(\d+)([a-z]?)$/.exec(id);
    if (!m) return Number.POSITIVE_INFINITY;
    return Number(m[1]) + (m[2] ? (m[2].charCodeAt(0) - 96) / 100 : 0);
}

export function planSync(existing: string, ctx: PromptContext): SyncSection[] {
    const tpl = templateChunks(ctx);
    const have = new Map<string, Chunk>();
    for (const c of splitChunks(existing)) {
        if (!have.has(c.id)) have.set(c.id, c);
    }

    const out: SyncSection[] = [];
    for (const id of SYNC_SECTIONS) {
        const t = tpl.get(id);
        if (!t) continue;
        const title = t.title.slice(0, 80);
        const cur = have.get(id);
        if (!cur) {
            out.push({ id, title, status: 'belum-ada', removed: [], added: clean(t.text).split('\n') });
        } else if (clean(cur.text) === clean(t.text)) {
            out.push({ id, title, status: 'sama', removed: [], added: [] });
        } else {
            out.push({ id, title, status: 'beda', ...lineDiff(clean(cur.text), clean(t.text)) });
        }
    }
    return out;
}

/** Hanya id yang diminta dan memang berbeda yang ditulis; baris kosong di ujung bagian lama dipertahankan. */
export function applySync(
    existing: string,
    ctx: PromptContext,
    ids: readonly string[],
): { text: string; applied: string[] } {
    const tpl = templateChunks(ctx);
    const chunks = splitChunks(existing);
    const applied: string[] = [];

    for (const id of SYNC_SECTIONS) {
        if (!ids.includes(id)) continue;
        const t = tpl.get(id);
        if (!t) continue;

        const idx = chunks.findIndex((c) => c.id === id);
        if (idx >= 0) {
            const cur = chunks[idx];
            if (clean(cur.text) === clean(t.text)) continue;
            const tail = cur.text.slice(cur.text.trimEnd().length);
            chunks[idx] = { ...cur, text: clean(t.text) + tail };
        } else {
            let at = chunks.findIndex((c, i) => i > 0 && orderKey(c.id) > orderKey(id));
            if (at < 0) at = chunks.length;
            chunks.splice(at, 0, { id, title: t.title, text: clean(t.text) + '\n' });
        }
        applied.push(id);
    }
    return { text: joinChunks(chunks), applied };
}

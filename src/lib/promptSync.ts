// Murni (tanpa fs): membandingkan bagian aturan prompt repo dengan template terbaru dan menerapkannya per bagian.
import { joinChunks, normalizeEol, splitChunks, type Chunk } from './promptDoc';
import type { PromptState } from './promptTypes';
import { buildRepoPrompt, type PromptContext } from './repoPrompt';
import type { ApiResponse } from './types';

/**
 * Bagian aturan yang ikut disinkron. Bagian 11 disinkron sebagian: hanya mulai dari butir "- Alur kerja:"
 * ke bawah (format prompt-update); catatan pengguna di atas butir itu dipertahankan.
 * Bagian 7a dan 7b (khusus repo frontend) hanya ditambah bila belum ada, lihat ADD_ONLY_SECTIONS.
 * Bagian 8 ditulis ulang bot lewat jalur lain, bagian 1 sampai 4, 9, dan CHANGELOG berisi isian manual.
 */
export const SYNC_SECTIONS: readonly string[] = ['5', '6', '6a', '6b', '6c', '7', '7a', '7b', '10', '11'];

/** Bagian isian manual: disisipkan bila belum ada, tidak pernah ditimpa bila sudah ada. */
export const ADD_ONLY_SECTIONS: readonly string[] = ['7a', '7b'];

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

/** Awal bagian bawaan template di bagian 11; yang di atasnya adalah catatan pengguna. */
const WAITING_MARKER = /^- Alur kerja:/;

const clean = (s: string): string => normalizeEol(s).trimEnd();

/** Bagian 11: catatan pengguna (sebelum penanda) dipertahankan, sisanya diganti dengan versi template. */
function mergeWaiting(current: string, template: string): string {
    const tpl = clean(template).split('\n');
    const t = tpl.findIndex((l) => WAITING_MARKER.test(l));
    if (t < 0) return current;

    const cur = clean(current).split('\n');
    const c = cur.findIndex((l) => WAITING_MARKER.test(l));
    const head = c >= 0 ? cur.slice(0, c) : cur;
    const blanks = current.slice(current.trimEnd().length);
    return [...head, ...tpl.slice(t)].join('\n') + blanks;
}

/** Teks yang seharusnya dimiliki bagian `id`, mengingat isi bagian saat ini. */
const wanted = (id: string, current: string, template: string): string =>
    id === '11' ? mergeWaiting(current, template) : template;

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
            continue;
        }
        if (ADD_ONLY_SECTIONS.includes(id)) {
            out.push({ id, title, status: 'sama', removed: [], added: [] });
            continue;
        }
        const want = clean(wanted(id, cur.text, t.text));
        if (clean(cur.text) === want) {
            out.push({ id, title, status: 'sama', removed: [], added: [] });
        } else {
            out.push({ id, title, status: 'beda', ...lineDiff(clean(cur.text), want) });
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
            if (ADD_ONLY_SECTIONS.includes(id)) continue;
            const cur = chunks[idx];
            const want = clean(wanted(id, cur.text, t.text));
            if (clean(cur.text) === want) continue;
            const tail = cur.text.slice(cur.text.trimEnd().length);
            chunks[idx] = { ...cur, text: want + tail };
        } else {
            let at = chunks.findIndex((c, i) => i > 0 && orderKey(c.id) > orderKey(id));
            if (at < 0) at = chunks.length;
            chunks.splice(at, 0, { id, title: t.title, text: clean(t.text) + '\n' });
        }
        applied.push(id);
    }
    return { text: joinChunks(chunks), applied };
}

import { dedent } from './promptUpdateParser';
import { headingId, joinChunks, splitChunks, type Chunk, type PromptDocs } from './promptDoc';
import type { ChangeSummary, OpResult, OpStatus, PromptOp, PromptTarget } from './promptTypes';

interface Outcome {
    status: OpStatus;
    detail: string;
    text?: string;
}

/* ===== Helper murni ===== */
const norm = (s: string) =>
    s
        .replace(/[`*]/g, '')
        .replace(/[“”]/g, '"')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

const keyOf = (s: string) =>
    norm(s)
        .replace(/^(?:[-*]\s+|\d+\.\s+)/, '')
        .replace(/^\[[ x]\]\s+/, '');

const indentOf = (s: string) => s.length - s.trimStart().length;
const isBullet = (s: string) => /^\s*(?:[-*]|\d+\.)\s/.test(s);
const alreadyHas = (hay: string, needle: string) => needle.trim() !== '' && norm(hay).includes(norm(needle));
const done = (lines: string[], detail: string): Outcome => ({ status: 'siap', detail, text: lines.join('\n') });

function boundaryOk(text: string, keyLen: number, key: string): boolean {
    const next = text[keyLen];
    if (next === undefined) return true;
    const lastAlnum = /[a-z0-9_]$/i.test(key);
    if (lastAlnum && /[a-z0-9_-]/i.test(next)) return false;
    if (next === '.' && /\d/.test(text[keyLen + 1] ?? '')) return false;
    return true;
}

function findItems(lines: string[], rawKey: string): number[] {
    const key = keyOf(rawKey);
    if (!key) return [];
    const hits: number[] = [];
    lines.forEach((line, i) => {
        if (isBlankLine(line) || line.trimStart().startsWith('#')) return;
        const k = keyOf(line);
        if (k.startsWith(key) && boundaryOk(k, key.length, key)) hits.push(i);
    });
    return hits;
}

const isBlankLine = (s: string) => s.trim() === '';

function spanEnd(lines: string[], start: number): number {
    const base = indentOf(lines[start]);
    let e = start;
    while (e + 1 < lines.length) {
        const n = lines[e + 1];
        if (isBlankLine(n) || indentOf(n) <= base) break;
        e++;
    }
    return e;
}

function reindent(body: string, indent: number): string[] {
    const pad = ' '.repeat(indent);
    return dedent(body.split('\n')).map((l) => (isBlankLine(l) ? '' : pad + l));
}

function stripWithMap(s: string): { out: string; map: number[] } {
    let out = '';
    const map: number[] = [];
    for (let i = 0; i < s.length; i++) {
        if (s[i] === '`' || s[i] === '*') continue;
        out += s[i];
        map.push(i);
    }
    return { out, map };
}

function allIndexes(hay: string, needle: string): number[] {
    const res: number[] = [];
    if (!needle) return res;
    let from = 0;
    for (; ;) {
        const i = hay.indexOf(needle, from);
        if (i < 0) return res;
        res.push(i);
        from = i + needle.length;
    }
}

type TextHit = { index: number; length: number } | 'none' | 'many';

function locateText(hay: string, needle: string): TextHit {
    const exact = allIndexes(hay, needle);
    if (exact.length === 1) return { index: exact[0], length: needle.length };
    if (exact.length > 1) return 'many';

    const h = stripWithMap(hay);
    const n = stripWithMap(needle).out;
    const loose = allIndexes(h.out, n);
    if (loose.length === 1) {
        const start = h.map[loose[0]];
        const endIdx = h.map[loose[0] + n.length - 1] + 1;
        return { index: start, length: endIdx - start };
    }
    return loose.length > 1 ? 'many' : 'none';
}

/* ===== Operasi per jenis ===== */
function replaceSection(chunk: Chunk, lines: string[], op: PromptOp): Outcome {
    const body = op.replacement.split('\n');

    if (chunk.id === '0' && !body.some((l) => /^#\s/.test(l))) {
        const next = [...lines];
        let changed = false;
        for (const l of body) {
            const m = /^([A-Za-z][\w ]*):/.exec(l);
            if (!m) continue;
            const at = next.findIndex((x) => x.startsWith(m[1] + ':'));
            if (at < 0) return { status: 'tidak-ditemukan', detail: `Baris "${m[1]}:" tidak ada di header.` };
            if (next[at] !== l) {
                next[at] = l;
                changed = true;
            }
        }
        return changed ? done(next, 'Baris header diganti.') : { status: 'sudah-ada', detail: 'Header sudah sama.' };
    }

    let trailing = 0;
    for (let i = lines.length - 1; i >= 0 && isBlankLine(lines[i]); i--) trailing++;
    const core = [...body];
    while (core.length && isBlankLine(core[core.length - 1])) core.pop();
    const next = headingId(core[0] ?? '') ? core : [lines[0], ...core];
    const text = [...next, ...Array<string>(trailing).fill('')].join('\n');
    return text === chunk.text
        ? { status: 'sudah-ada', detail: 'Bagian sudah sama.' }
        : { status: 'siap', detail: 'Seluruh bagian diganti.', text };
}

function itemOp(chunk: Chunk, lines: string[], op: PromptOp): Outcome {
    const hits = findItems(lines, op.key ?? '');
    if (hits.length === 0) {
        if (op.kind !== 'hapus-butir' && alreadyHas(chunk.text, op.replacement)) {
            return { status: 'sudah-ada', detail: 'Butir baru sudah ada di bagian ini.' };
        }
        return { status: 'tidak-ditemukan', detail: `Butir berawalan "${op.key}" tidak ditemukan di bagian ini.` };
    }
    if (hits.length > 1) {
        return {
            status: 'ambigu',
            detail: `Awalan "${op.key}" cocok dengan ${hits.length} baris (baris ke-${hits.map((h) => h + 1).join(', ')}).`,
        };
    }

    const start = hits[0];
    const end = spanEnd(lines, start);
    const indent = indentOf(lines[start]);
    const next = [...lines];

    if (op.kind === 'hapus-butir') {
        next.splice(start, end - start + 1);
        return done(next, 'Butir dihapus.');
    }
    if (op.kind === 'sisip-setelah-butir') {
        if (alreadyHas(chunk.text, op.replacement)) return { status: 'sudah-ada', detail: 'Isi sudah ada.' };
        next.splice(end + 1, 0, ...reindent(op.replacement, indent));
        return done(next, `Disisipkan setelah baris ke-${end + 1}.`);
    }
    const fresh = reindent(op.replacement, indent);
    if (lines.slice(start, end + 1).join('\n') === fresh.join('\n')) {
        return { status: 'sudah-ada', detail: 'Butir sudah sama.' };
    }
    next.splice(start, end - start + 1, ...fresh);
    return done(next, `Baris ke-${start + 1} diganti.`);
}

function textOp(chunk: Chunk, op: PromptOp): Outcome {
    const hit = locateText(chunk.text, op.key ?? '');
    if (hit === 'none') {
        if (op.kind === 'ganti-teks' && alreadyHas(chunk.text, op.replacement)) {
            return { status: 'sudah-ada', detail: 'Teks baru sudah ada.' };
        }
        return { status: 'tidak-ditemukan', detail: 'Kalimat yang dicari tidak ditemukan (mungkin sudah berubah).' };
    }
    if (hit === 'many') return { status: 'ambigu', detail: 'Kalimat yang dicari muncul lebih dari sekali.' };

    const before = chunk.text.slice(0, hit.index);
    let after = chunk.text.slice(hit.index + hit.length);
    if (op.kind === 'hapus-teks') {
        if (before.endsWith(' ') && after.startsWith(' ')) after = after.slice(1);
        return { status: 'siap', detail: 'Kalimat dihapus.', text: before + after };
    }
    return { status: 'siap', detail: 'Kalimat diganti.', text: before + op.replacement + after };
}

function applyOne(chunk: Chunk, op: PromptOp): Outcome {
    const lines = chunk.text.split('\n');

    switch (op.kind) {
        case 'ganti-bagian':
            return replaceSection(chunk, lines, op);
        case 'sisip-awal': {
            if (isBlankLine(op.replacement)) {
                return {
                    status: 'manual',
                    detail: 'Isi yang disisipkan kosong, jadi tidak ada yang diterapkan. Periksa tempelan: baris --- atau isi butirnya mungkin hilang.',
                };
            }
            if (alreadyHas(chunk.text, op.replacement)) return { status: 'sudah-ada', detail: 'Isi sudah ada.' };
            lines.splice(chunk.id === '0' ? 0 : 1, 0, ...op.replacement.split('\n'));
            return done(lines, 'Disisipkan tepat setelah judul bagian.');
        }
        case 'sisip-akhir': {
            if (alreadyHas(chunk.text, op.replacement)) return { status: 'sudah-ada', detail: 'Isi sudah ada.' };
            let trailing = 0;
            while (lines.length && isBlankLine(lines[lines.length - 1])) {
                lines.pop();
                trailing++;
            }
            const body = op.replacement.split('\n');
            const needBlank = !(lines.length && isBullet(lines[lines.length - 1]) && isBullet(body[0]));
            lines.push(...(needBlank ? [''] : []), ...body, ...Array<string>(trailing).fill(''));
            return done(lines, 'Ditambahkan di akhir bagian.');
        }
        case 'ganti-butir':
        case 'hapus-butir':
        case 'sisip-setelah-butir':
            return itemOp(chunk, lines, op);
        case 'ganti-teks':
        case 'hapus-teks':
            return textOp(chunk, op);
        default:
            return { status: 'manual', detail: 'Perlu dikerjakan manual.' };
    }
}

/* ===== Diff sederhana: awalan dan akhiran sama dibuang ===== */
function lineDiff(before: string, after: string): { removed: string[]; added: string[] } {
    const a = before.split('\n');
    const b = after.split('\n');
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0;
    while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    return { removed: a.slice(p, a.length - s), added: b.slice(p, b.length - s) };
}

/* ===== Titik masuk ===== */
export function evaluateOps(
    docs: PromptDocs,
    ops: PromptOp[],
): { next: PromptDocs; results: OpResult[]; changes: ChangeSummary[] } {
    const work = new Map<PromptTarget, Chunk[]>();
    for (const [target, text] of Object.entries(docs)) work.set(target, splitChunks(text));
    const touched = new Map<string, { target: PromptTarget; id: string; before: string }>();
    const results: OpResult[] = [];

    for (const op of ops) {
        if (op.kind === 'manual') {
            results.push({ op, status: 'manual', detail: 'Perintah tidak dikenali otomatis. Kerjakan manual.' });
            continue;
        }
        const chunks = work.get(op.target);
        if (!chunks) {
            results.push({ op, status: 'tidak-ditemukan', detail: `Prompt ${op.target} belum diimpor.` });
            continue;
        }
        const idx = chunks.findIndex((c) => c.id === op.section);
        if (idx < 0) {
            results.push({ op, status: 'tidak-ditemukan', detail: `Bagian "${op.section}" tidak ada di prompt ${op.target}.` });
            continue;
        }
        const chunk = chunks[idx];
        const out = applyOne(chunk, op);
        if (out.status === 'siap' && out.text !== undefined) {
            const k = `${op.target}:${chunk.id}`;
            if (!touched.has(k)) touched.set(k, { target: op.target, id: chunk.id, before: chunk.text });
            chunks[idx] = { ...chunk, text: out.text };
        }
        results.push({ op, status: out.status, detail: out.detail });
    }

    const changes: ChangeSummary[] = [];
    for (const t of touched.values()) {
        const now = work.get(t.target)?.find((c) => c.id === t.id);
        if (!now || now.text === t.before) continue;
        changes.push({ target: t.target, section: t.id, ...lineDiff(t.before, now.text) });
    }

    const next: PromptDocs = {};
    for (const [target, chunks] of work) next[target] = joinChunks(chunks);

    return { next, results, changes };
}

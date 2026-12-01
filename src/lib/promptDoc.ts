import type { PromptTarget, SectionInfo } from './promptTypes';

export interface Chunk {
    id: string;
    title: string;
    text: string;
}

export type PromptDocs = Record<PromptTarget, string>;

/** `## 4.`, `## 7b.`, `### 9b.`, `## CHANGELOG`. Judul lain (mis. `### 9.1 Modul`, `## Uji:`) bukan batas bagian. */
export const HEADING_REGEX = /^(?:##\s+(\d+[a-z]?)\.|###\s+(\d+[a-z])\.|##\s+(CHANGELOG)\s*$)/i;

const FENCE_OPEN = /^\s*(`{3,}|~{3,})/;
const FENCE_CLOSE = /^\s*(`{3,}|~{3,})\s*$/;

export const MARKER_PREFIX = '<!-- PROMPPANEL:';

/** Penanda awal target apa pun, mis. `<!-- PROMPPANEL:BEGIN API -->`. */
const BEGIN_REGEX = /<!-- PROMPPANEL:BEGIN ([A-Z0-9-]+) -->/g;

export const normalizeEol = (s: string): string => s.replace(/\r\n?/g, '\n');

export function headingId(line: string): string | null {
    const m = HEADING_REGEX.exec(line);
    if (!m) return null;
    return (m[1] ?? m[2] ?? m[3]).toLowerCase();
}

/** Pemisahan tanpa kehilangan satu karakter pun: joinChunks(splitChunks(x)) === x. */
export function splitChunks(src: string): Chunk[] {
    const parts: { id: string; title: string; lines: string[] }[] = [{ id: '0', title: 'Header', lines: [] }];
    let fence: string | null = null;

    for (const line of normalizeEol(src).split('\n')) {
        if (fence !== null) {
            const close = FENCE_CLOSE.exec(line);
            if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
        } else {
            const open = FENCE_OPEN.exec(line);
            if (open) {
                fence = open[1];
            } else {
                const id = headingId(line);
                if (id) {
                    parts.push({ id, title: line.replace(/^#+\s*/, '').trim(), lines: [] });
                }
            }
        }
        parts[parts.length - 1].lines.push(line);
    }

    return parts.map((p) => ({ id: p.id, title: p.title, text: p.lines.join('\n') }));
}

export const joinChunks = (chunks: Chunk[]): string => chunks.map((c) => c.text).join('\n');

export function listSections(src: string): SectionInfo[] {
    return splitChunks(src).map((c) => ({ id: c.id, title: c.title.slice(0, 80), chars: c.text.length }));
}

export function readVersionLine(src: string): string {
    const m = /^Versi:\s*(.+)$/m.exec(normalizeEol(src));
    return m ? m[1].trim() : '';
}

const begin = (t: PromptTarget) => `${MARKER_PREFIX}BEGIN ${t} -->`;
const end = (t: PromptTarget) => `${MARKER_PREFIX}END ${t} -->`;

/** Hanya target yang isinya ada yang ditulis, sesuai urutan kunci di docs. */
export function serializeDocs(docs: PromptDocs): string {
    const block = (t: PromptTarget) => `${begin(t)}\n${normalizeEol(docs[t]).replace(/\s+$/, '')}\n${end(t)}`;
    const active = Object.keys(docs).filter((t) => docs[t].trim() !== '');
    return `${active.map(block).join('\n\n')}\n`;
}

/** Membaca semua pasangan BEGIN/END. Null bila tidak ada satu pun, atau ada BEGIN tanpa END. */
export function parseDocFile(raw: string): PromptDocs | null {
    const src = normalizeEol(raw);
    const out: PromptDocs = {};
    for (const m of src.matchAll(BEGIN_REGEX)) {
        const target = m[1];
        const from = (m.index ?? 0) + m[0].length;
        const b = src.indexOf(end(target), from);
        if (b < 0) return null;
        out[target] = src.slice(from, b).replace(/^\n/, '').replace(/\n$/, '');
    }
    return Object.keys(out).length > 0 ? out : null;
}

export const hasMarker = (s: string): boolean => s.includes(MARKER_PREFIX);

import { PROMPT_TARGETS, type PromptTarget, type SectionInfo } from './promptTypes';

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

/** Target yang boleh tidak ada di file (file lama hanya punya FE dan BE). */
const OPTIONAL_TARGETS: readonly PromptTarget[] = ['CANVAS'];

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

/** FE dan BE selalu ditulis; target opsional (CANVAS) hanya bila isinya ada. */
export function serializeDocs(docs: PromptDocs): string {
    const block = (t: PromptTarget) => `${begin(t)}\n${normalizeEol(docs[t]).replace(/\s+$/, '')}\n${end(t)}`;
    const active = PROMPT_TARGETS.filter((t) => !OPTIONAL_TARGETS.includes(t) || docs[t].trim() !== '');
    return `${active.map(block).join('\n\n')}\n`;
}

export function parseDocFile(raw: string): PromptDocs | null {
    const src = normalizeEol(raw);
    const out: Partial<PromptDocs> = {};
    for (const t of PROMPT_TARGETS) {
        const a = src.indexOf(begin(t));
        const b = src.indexOf(end(t));
        if (a < 0 && b < 0 && OPTIONAL_TARGETS.includes(t)) {
            out[t] = '';
            continue;
        }
        if (a < 0 || b < a) return null;
        out[t] = src.slice(a + begin(t).length, b).replace(/^\n/, '').replace(/\n$/, '');
    }
    return out as PromptDocs;
}

export const hasMarker = (s: string): boolean => s.includes(MARKER_PREFIX);
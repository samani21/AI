import { normalizeEol } from './promptDoc';
import type { OpKind, PromptOp, PromptTarget } from './promptTypes';

type OpDraft = Omit<PromptOp, 'index'>;

/* ===== Penanda baris ===== */
const STOP_LINE = /^\s*(?:#{1,6}\s*)?(?:\*\*)?Langkah berikutnya\b/i;
const BLOCK_LINE = /^\s*(?:#{1,6}\s*)?(?:\*\*)?GANTI\s+BAGIAN\s+(\d+[a-z]?|CHANGELOG)\b(.*)$/i;
const CHANGELOG_LINE = /^\s*(?:#{1,6}\s*)?(?:\*\*)?CHANGELOG\b(.*)$/;
const CANON_OPEN = /^(`{3,})prompt-update\s*$/;

/** Salinan dari layar membuang pagar kode dan hanya menyisakan label "prompt-update" sebagai baris sendiri. */
const CANON_LABEL = /^\s*prompt-update\s*$/i;
const CANON_HEAD = /^\s*target\s*:/i;
/**
 * Judul penutup jawaban Claude yang menandai akhir blok tanpa pagar.
 * Hanya frasa judul yang memang dipakai format jawaban, supaya baris isi prompt tidak ikut terpotong.
 */
const BARE_STOP =
    /^\s*(?:#{1,6}\s*)?(?:\*\*)?(?:Catatan untuk\b|Bawa ke chat\b|Hal yang perlu dicek\b|Temuan,\s*terpisah\b|Bagian prompt yang akan diupdate\b|Daftar bagian prompt\b)/i;
/** Penutup eksplisit (opsional) yang bisa ditulis Claude setelah blok terakhir. */
const BARE_END = /^\s*(?:akhir|selesai)-update\s*$/i;
const FENCE_LINE = /^\s*`{3,}/;
/** Baris butir daftar: "- ...", "* ...", atau "1. ...". */
const BULLET_LINE = /^\s*(?:[-*]|\d+\.)\s/;
/** Aksi yang isinya berupa butir; hanya untuk ini ekor kalimat biasa dipotong. */
const BULLET_KINDS: readonly string[] = ['ganti-butir', 'sisip-awal', 'sisip-akhir', 'sisip-setelah-butir'];

const CANON_KINDS: readonly OpKind[] = [
    'ganti-bagian',
    'ganti-butir',
    'hapus-butir',
    'sisip-awal',
    'sisip-akhir',
    'sisip-setelah-butir',
    'ganti-teks',
    'hapus-teks',
];

/* ===== Helper murni ===== */
const isBlank = (s: string) => s.trim() === '';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Baris "PROMPT <TARGET>" untuk target yang dikenal; id terpanjang dicoba lebih dulu. */
function buildTargetLine(targets: readonly PromptTarget[]): RegExp | null {
    if (targets.length === 0) return null;
    const alt = [...targets]
        .sort((a, b) => b.length - a.length)
        .map(escapeRegex)
        .join('|');
    return new RegExp(`^\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?PROMPT\\s+(${alt})(?![A-Za-z0-9-])`, 'i');
}

function trimBlank(lines: string[]): string[] {
    let a = 0;
    let b = lines.length;
    while (a < b && isBlank(lines[a])) a++;
    while (b > a && isBlank(lines[b - 1])) b--;
    return lines.slice(a, b);
}

/** Buang baris penutup "akhir-update" (atau "selesai-update") di ujung isi blok, di dalam maupun tanpa pagar. */
function dropEndMarker(lines: string[]): string[] {
    const out = trimBlank(lines);
    while (out.length > 0 && BARE_END.test(out[out.length - 1])) {
        out.pop();
        while (out.length > 0 && isBlank(out[out.length - 1])) out.pop();
    }
    return out;
}

export function dedent(lines: string[]): string[] {
    const indents = lines.filter((l) => !isBlank(l)).map((l) => l.length - l.trimStart().length);
    const min = indents.length ? Math.min(...indents) : 0;
    return lines.map((l) => (isBlank(l) ? '' : l.slice(min)));
}

/** Buang sisa pagar kode (mis. baris "markdown" dari salinan) dan rapikan. */
function cleanBody(lines: string[]): string[] {
    let out = trimBlank(lines);
    if (out.length && /^(markdown|md)$/i.test(out[0].trim())) out = out.slice(1);
    else if (out.length && /^```\w*\s*$/.test(out[0])) {
        out = out.slice(1);
        if (out.length && /^```\s*$/.test(out[out.length - 1])) out = out.slice(0, -1);
    }
    return dedent(trimBlank(out));
}

function cleanKey(raw: string): string {
    let k = raw.trim();
    const q = /^(["“`])(.*?)(["”`])/.exec(k);
    if (q) k = q[2];
    k = k.replace(/\s*(?:\.{3}|…).*$/, '');
    k = k.replace(/^[-*]\s+/, '').replace(/[,;]+$/, '');
    return k.trim();
}

function nextNonBlank(lines: string[], from: number): string {
    for (let k = from; k < lines.length; k++) {
        if (!isBlank(lines[k])) return lines[k];
    }
    return '';
}

/** Baris yang mengakhiri blok `prompt-update` tanpa pagar kode. */
function isBareBoundary(line: string): boolean {
    return (
        CANON_LABEL.test(line) ||
        CANON_OPEN.test(line) ||
        STOP_LINE.test(line) ||
        BARE_STOP.test(line) ||
        BARE_END.test(line)
    );
}

/** Rapikan blok tanpa pagar: buang baris kosong di ujung dan satu pagar penutup yang tersalin sendirian. */
function cleanBare(lines: string[]): string[] {
    const out = trimBlank(lines);
    const fences = out.filter((l) => FENCE_LINE.test(l)).length;
    if (fences % 2 === 1 && out.length && FENCE_LINE.test(out[out.length - 1])) out.pop();
    return trimBlank(out);
}

/**
 * Blok tanpa pagar yang isinya daftar butir berhenti di baris kosong yang diikuti kalimat biasa
 * tanpa indentasi (mis. "Dipertahankan: ..." dari ringkasan jawaban). Blok lain dibiarkan utuh.
 */
function cutBulletTail(lines: string[]): string[] {
    const sep = lines.findIndex((l) => l.trim() === '---');
    if (sep < 0) return lines;

    let kind = '';
    for (const l of lines.slice(0, sep)) {
        const m = /^\s*aksi\s*:\s*(\S+)/i.exec(l);
        if (m) kind = m[1].toLowerCase();
    }
    if (!BULLET_KINDS.includes(kind)) return lines;

    const body = lines.slice(sep + 1);
    const first = body.find((l) => !isBlank(l));
    if (first === undefined || !BULLET_LINE.test(first)) return lines;

    for (let k = 0; k < body.length; k++) {
        if (!isBlank(body[k])) continue;
        const next = nextNonBlank(body, k + 1);
        const indent = next.length - next.trimStart().length;
        if (next !== '' && !BULLET_LINE.test(next) && indent === 0) {
            return [...lines.slice(0, sep + 1), ...body.slice(0, k)];
        }
    }
    return lines;
}

/* ===== Perintah di dalam satu blok ===== */
interface Instruction {
    kind: OpKind;
    key: string;
    newText?: string;
}

const GENERIC = /^(?:ganti|ubah|hapus|tambah(?:kan)?|di\s+(?:bawah|bagian|akhir|awal|butir))\b/i;

function parseInstruction(line: string): Instruction | null {
    const t = line
        .trim()
        .replace(/^\d+\.\s+/, '')
        .replace(/^dan\s+/i, '');
    if (!t || /^[-*]\s/.test(t)) return null;

    let m = /^hapus\b.*?\bkalimat\s+["“](.+?)["”]/i.exec(t);
    if (m) return { kind: 'hapus-teks', key: m[1] };

    m = /^(?:.*?,\s*)?(?:ganti|ubah)\b.*?\bkalimat\s+["“](.+?)["”]\s+(?:menjadi|dengan)\s+["“](.+?)["”]\.?\s*$/i.exec(t);
    if (m) return { kind: 'ganti-teks', key: m[1], newText: m[2] };

    m = /^(?:.*?,\s*)?(?:ganti|ubah)\b.*?\bkalimat\s+["“](.+?)["”]\s+dengan\s*:\s*$/i.exec(t);
    if (m) return { kind: 'ganti-teks', key: m[1] };

    m = /^ganti\s+(?:butir|baris)\s+(.+?)\s+dengan(?:\s+versi\s+ini(?:\s*\([^)]*\))?)?\s*:\s*$/i.exec(t);
    if (m) return { kind: 'ganti-butir', key: cleanKey(m[1]) };

    m = /^di\s+bawah\s+(?:butir|baris)\s+(.+?),?\s+tambahkan\s*:\s*$/i.exec(t);
    if (m) return { kind: 'sisip-setelah-butir', key: cleanKey(m[1]) };

    if (GENERIC.test(t)) return { kind: 'manual', key: t };
    return null;
}

function parseInstructions(target: PromptTarget, section: string, lines: string[]): OpDraft[] {
    const ops: OpDraft[] = [];
    let i = 0;
    while (i < lines.length) {
        const ins = parseInstruction(lines[i]);
        if (!ins) {
            i++;
            continue;
        }
        let j = i + 1;
        while (j < lines.length && !parseInstruction(lines[j])) j++;
        const body = trimBlank(lines.slice(i + 1, j));
        const raw = [lines[i], ...body].join('\n');

        if (ins.kind === 'manual') {
            ops.push({ target, section, kind: 'manual', key: ins.key, replacement: dedent(body).join('\n'), raw });
        } else if (ins.kind === 'ganti-teks') {
            const replacement = ins.newText ?? dedent(body).join('\n').trim();
            ops.push({ target, section, kind: 'ganti-teks', key: ins.key, replacement, raw });
        } else if (ins.kind === 'hapus-teks') {
            ops.push({ target, section, kind: 'hapus-teks', key: ins.key, replacement: '', raw });
        } else {
            ops.push({ target, section, kind: ins.kind, key: ins.key, replacement: dedent(body).join('\n'), raw });
        }
        i = j;
    }
    return ops;
}

/* ===== Satu blok "GANTI BAGIAN n" ===== */
interface Block {
    target: PromptTarget;
    section: string;
    hint: string;
    lines: string[];
}

function blockToOps(block: Block): OpDraft[] {
    const { target, section } = block;
    const hint = block.hint.toLowerCase().replace(/\*\*/g, '');
    const body = cleanBody(block.lines);
    if (body.length === 0) return [];
    const raw = body.join('\n');
    const make = (kind: OpKind, key?: string): OpDraft => ({ target, section, kind, key, replacement: raw, raw });

    const below = /tambah\s+di\s+bawah\s+butir\s+(.+?)\)?\s*$/i.exec(block.hint.replace(/\*\*/g, ''));
    if (below) return [make('sisip-setelah-butir', cleanKey(below[1]))];
    if (/paling\s+atas|di\s+atas|di\s+awal/.test(hint)) return [make('sisip-awal')];
    if (/akhir/.test(hint)) return [make('sisip-akhir')];
    if (parseInstruction(body[0])) return parseInstructions(target, section, body);
    if (section === 'changelog') return [make('sisip-awal')];
    return [make('ganti-bagian')];
}

/* ===== Format baku prompt-update (dengan atau tanpa pagar kode) ===== */
function parseCanonical(blockLines: string[], targets: readonly PromptTarget[]): OpDraft | null {
    const sep = blockLines.findIndex((l) => l.trim() === '---');
    const headLines = sep >= 0 ? blockLines.slice(0, sep) : blockLines;
    const bodyLines = sep >= 0 ? blockLines.slice(sep + 1) : [];
    const head: Record<string, string> = {};
    for (const l of headLines) {
        const c = l.indexOf(':');
        if (c > 0) head[l.slice(0, c).trim().toLowerCase()] = l.slice(c + 1).trim();
    }
    const raw = blockLines.join('\n');
    const targetText = head.target?.toUpperCase();
    const known = targetText !== undefined && targets.includes(targetText);
    const kind = head.aksi as OpKind | undefined;
    const section = head.bagian?.toLowerCase();

    if (!targetText || !known || !section || !kind || !CANON_KINDS.includes(kind)) {
        return {
            target: targetText && known ? targetText : (targets[0] ?? '?'),
            section: section ?? '?',
            kind: 'manual',
            key: known
                ? 'Blok prompt-update tidak lengkap (butuh target, bagian, aksi).'
                : `Target "${head.target ?? ''}" tidak dikenal. Pilihan: ${targets.join(', ') || '(belum ada)'}.`,
            replacement: '',
            raw,
        };
    }
    const replacement = trimBlank(dropEndMarker(bodyLines)).join('\n');
    return { target: targetText, section, kind, key: head.cari || undefined, replacement, raw };
}

/* ===== Titik masuk ===== */
export function parseUpdateResponse(text: string, targets: readonly PromptTarget[]): PromptOp[] {
    const lines = normalizeEol(text).split('\n');
    const drafts: OpDraft[] = [];
    const loose: string[] = [];
    const targetLine = buildTargetLine(targets);

    for (let i = 0; i < lines.length; i++) {
        // 1) Blok berpagar: ```prompt-update ... ```
        const open = CANON_OPEN.exec(lines[i]);
        if (open) {
            const close = new RegExp('^`{' + open[1].length + ',}\\s*$');
            const inner: string[] = [];
            i++;
            while (i < lines.length && !close.test(lines[i])) inner.push(lines[i++]);
            const d = parseCanonical(inner, targets);
            if (d) drafts.push(d);
            continue;
        }

        // 2) Blok tanpa pagar (salinan layar): baris "prompt-update" lalu "target: ..."
        if (CANON_LABEL.test(lines[i]) && CANON_HEAD.test(nextNonBlank(lines, i + 1))) {
            const inner: string[] = [];
            i++;
            while (i < lines.length && !isBareBoundary(lines[i])) inner.push(lines[i++]);
            const d = parseCanonical(cutBulletTail(cleanBare(inner)), targets);
            if (d) drafts.push(d);
            // Baris penutup eksplisit dibuang; baris batas lain diproses lagi oleh putaran berikutnya.
            if (!(i < lines.length && BARE_END.test(lines[i]))) i--;
            continue;
        }

        loose.push(lines[i]);
    }

    let target: PromptTarget | null = null;
    let current: Block | null = null;
    const flush = () => {
        if (current) drafts.push(...blockToOps(current));
        current = null;
    };

    for (const line of loose) {
        if (STOP_LINE.test(line)) {
            flush();
            target = null;
            continue;
        }
        const t = targetLine ? targetLine.exec(line) : null;
        if (t) {
            flush();
            target = t[1].toUpperCase();
            continue;
        }
        if (target) {
            const b = BLOCK_LINE.exec(line);
            if (b) {
                flush();
                current = { target, section: b[1].toLowerCase(), hint: b[2].trim(), lines: [] };
                continue;
            }
            const c = CHANGELOG_LINE.exec(line);
            if (c && /tambah|\(/i.test(c[1])) {
                flush();
                current = { target, section: 'changelog', hint: c[1].trim(), lines: [] };
                continue;
            }
        }
        if (current) current.lines.push(line);
    }
    flush();

    return drafts.map((d, index) => ({ ...d, index }));
}

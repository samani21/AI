import { normalizeEol } from './promptDoc';
import { isTargetName, toTarget, type PromptTarget } from './promptTypes';

/** Baris pertama yang tidak kosong harus "target: NAMA". */
const TARGET_LINE = /^\s*target\s*:\s*(\S+)\s*$/i;

export interface ParsedImport {
    target: PromptTarget | null;
    text: string;
    problem: string | null;
}

/** Murni (tanpa Node), dipakai server dan kartu impor. */
export function parseImport(raw: string): ParsedImport {
    const clean = normalizeEol(raw);
    const lines = clean.split('\n');
    const first = lines.findIndex((l) => l.trim() !== '');
    if (first < 0) return { target: null, text: '', problem: 'Isi kosong.' };

    const m = TARGET_LINE.exec(lines[first]);
    if (!m) {
        return {
            target: null,
            text: clean.trim(),
            problem: 'Baris pertama harus "target: NAMA" (contoh: target: BOT).',
        };
    }

    const target = toTarget(m[1]);
    const text = lines
        .slice(first + 1)
        .join('\n')
        .trim();
    if (!isTargetName(target)) {
        return {
            target: null,
            text,
            problem: `Nama target "${m[1]}" tidak valid. Pakai huruf besar, angka, atau strip; mulai dengan huruf; maksimal 24 karakter; bukan "ALL".`,
        };
    }
    if (text === '') {
        return { target, text, problem: `Prompt ${target} masih kosong; tempel isinya di bawah baris target.` };
    }
    return { target, text, problem: null };
}

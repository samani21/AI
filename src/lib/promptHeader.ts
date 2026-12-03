// Murni (tanpa fs): memperbarui baris "Versi: ... | Diperbarui: ..." di header prompt.
import { joinChunks, splitChunks } from './promptDoc';

const pad = (n: number) => String(n).padStart(2, '0');

/** Tanggal lokal format YYYY-MM-DD. */
export const localDate = (d = new Date()): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const VERSION_LINE = /^(Versi:\s*)([^|\r\n]*?)(\s*\|\s*Diperbarui:\s*)\d{4}-\d{2}-\d{2}/m;
/** Entri CHANGELOG teratas, mis. "- v2.8 (2026-12-03): ...". */
const TOP_ENTRY = /^-\s+v(\d+(?:\.\d+)*)\s+\(\d{4}-\d{2}-\d{2}\)/m;

/**
 * Tanggal "Diperbarui" selalu diganti `today`. Versi hanya diganti bila `fromChangelog`
 * dan CHANGELOG punya entri teratas berformat "- vX.Y (tanggal)"; selain itu versi dipertahankan.
 * Tanpa baris Versi di header, teks dikembalikan apa adanya.
 */
export function refreshHeader(text: string, today: string, fromChangelog: boolean): string {
    const chunks = splitChunks(text);
    const head = chunks[0];
    if (!head || head.id !== '0') return text;

    const m = VERSION_LINE.exec(head.text);
    if (!m) return text;

    let version = m[2].trim();
    if (fromChangelog) {
        const log = chunks.find((c) => c.id === 'changelog');
        const top = log ? TOP_ENTRY.exec(log.text) : null;
        if (top) version = top[1];
    }

    const line = `${m[1]}${version}${m[3]}${today}`;
    chunks[0] = { ...head, text: head.text.replace(VERSION_LINE, () => line) };
    return joinChunks(chunks);
}

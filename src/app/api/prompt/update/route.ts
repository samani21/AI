import { evaluateOps } from '@/lib/promptApply';
import { hasMarker, normalizeEol } from '@/lib/promptDoc';
import { parseUpdateResponse } from '@/lib/promptUpdateParser';
import { buildState, readDocs, writeDocs } from '@/lib/promptStore';
import { PROMPT_TARGETS } from '@/lib/promptTypes';
import { errorMessage, fail, ok } from '@/lib/response';

const MAX_CHARS = 800_000;

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { text?: unknown; apply?: unknown };
        const text = typeof body.text === 'string' ? normalizeEol(body.text) : '';
        if (!text.trim()) return fail('Respons Claude masih kosong.', 400);
        if (text.length > MAX_CHARS) return fail('Respons terlalu besar.', 413);

        const docs = await readDocs();
        if (!docs) return fail('PROMPPANEL.md belum ada. Lakukan impor awal dulu.', 400);

        const ops = parseUpdateResponse(text);
        if (ops.length === 0) {
            return fail('Tidak ada perintah update yang dikenali (cari blok "prompt-update" atau "PROMPT FE/BE/CANVAS" + "GANTI BAGIAN n").', 400);
        }

        const missing = [...new Set(ops.map((o) => o.target))].filter((t) => docs[t].trim() === '');
        if (missing.length > 0) {
            return fail(`Respons memuat update untuk ${missing.join(', ')}, tetapi prompt itu belum diimpor. Impor dulu di halaman Prompt.`, 400);
        }

        const { next, results, changes } = evaluateOps(docs, ops);
        const ready = results.filter((r) => r.status === 'siap').length;

        if (body.apply !== true) {
            return ok({ results, changes, applied: false, appliedCount: 0, state: buildState(docs) });
        }
        if (ready === 0) return fail('Tidak ada operasi berstatus Siap untuk diterapkan.', 400, { results, changes });
        if (PROMPT_TARGETS.some((t) => hasMarker(next[t]))) {
            return fail('Hasil update memuat penanda PROMPPANEL; dibatalkan.', 400);
        }

        const backupFile = await writeDocs(next);
        return ok({ results, changes, applied: true, appliedCount: ready, backupFile, state: buildState(next) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal memproses update prompt'));
    }
}
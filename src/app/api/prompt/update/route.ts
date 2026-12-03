import { evaluateOps } from '@/lib/promptApply';
import { hasMarker, normalizeEol, type PromptDocs } from '@/lib/promptDoc';
import { localDate, refreshHeader } from '@/lib/promptHeader';
import { parseUpdateResponse } from '@/lib/promptUpdateParser';
import { buildState, listTargets, readDocs, writeChanged } from '@/lib/promptStore';
import type { OpResult } from '@/lib/promptTypes';
import { errorMessage, fail, ok } from '@/lib/response';

const MAX_CHARS = 800_000;

/**
 * Baris Versi/Diperbarui ikut diperbarui untuk tiap target yang benar-benar berubah.
 * Versi diambil dari entri CHANGELOG teratas hanya bila ada blok CHANGELOG yang siap diterapkan;
 * bila blok menyentuh bagian 0 (header), baris itu dianggap sudah diatur pengguna dan tidak ditimpa.
 */
function stampHeaders(next: PromptDocs, results: OpResult[]): PromptDocs {
    const flags = new Map<string, { changelog: boolean; header: boolean }>();
    for (const r of results) {
        if (r.status !== 'siap') continue;
        const cur = flags.get(r.op.target) ?? { changelog: false, header: false };
        if (r.op.section === 'changelog') cur.changelog = true;
        if (r.op.section === '0') cur.header = true;
        flags.set(r.op.target, cur);
    }

    const today = localDate();
    const out: PromptDocs = { ...next };
    for (const [target, f] of flags) {
        if (f.header || out[target] === undefined) continue;
        out[target] = refreshHeader(out[target], today, f.changelog);
    }
    return out;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { text?: unknown; apply?: unknown };
        const text = typeof body.text === 'string' ? normalizeEol(body.text) : '';
        if (!text.trim()) return fail('Respons Claude masih kosong.', 400);
        if (text.length > MAX_CHARS) return fail('Respons terlalu besar.', 413);

        const docs = await readDocs();
        if (!docs) return fail('Belum ada prompt. Impor dulu (awali dengan baris "target: NAMA").', 400);

        const targets = listTargets(docs);
        const ops = parseUpdateResponse(text, targets);
        if (ops.length === 0) {
            return fail('Tidak ada perintah update yang dikenali (cari blok "prompt-update" atau "PROMPT <TARGET>" + "GANTI BAGIAN n").', 400);
        }

        const { next, results, changes } = evaluateOps(docs, ops);
        const ready = results.filter((r) => r.status === 'siap').length;

        if (body.apply !== true) {
            return ok({ results, changes, applied: false, appliedCount: 0, state: buildState(docs, targets) });
        }
        if (ready === 0) return fail('Tidak ada operasi berstatus Siap untuk diterapkan.', 400, { results, changes });

        const stamped = stampHeaders(next, results);
        if (Object.values(stamped).some(hasMarker)) {
            return fail('Hasil update memuat penanda PROMPPANEL; dibatalkan.', 400);
        }

        const backupFile = await writeChanged(docs, stamped);
        return ok({
            results,
            changes,
            applied: true,
            appliedCount: ready,
            backupFile,
            state: buildState(stamped, listTargets(stamped)),
        });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal memproses update prompt'));
    }
}

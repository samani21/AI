import type { PromptDocs } from '@/lib/promptDoc';
import { buildState, deleteDoc, listTargets, readDocs } from '@/lib/promptStore';
import { isTargetName, toTarget } from '@/lib/promptTypes';
import { errorMessage, fail, ok } from '@/lib/response';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { target?: unknown };
        const target = typeof body.target === 'string' ? toTarget(body.target) : '';
        if (!isTargetName(target)) return fail('Nama target tidak valid.', 400);

        const docs = await readDocs();
        if (!docs || docs[target] === undefined) return fail(`Prompt ${target} tidak ditemukan.`, 404);

        const backupFile = await deleteDoc(target);

        const rest: PromptDocs = { ...docs };
        delete rest[target];
        const left = Object.keys(rest).length > 0 ? rest : null;
        return ok({ state: buildState(left, listTargets(left)), backupFile, target });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menghapus prompt'));
    }
}

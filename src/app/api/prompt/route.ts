import { buildState, readDocs, slotTargets } from '@/lib/promptStore';
import { errorMessage, fail, ok } from '@/lib/response';

export async function GET() {
    try {
        const docs = await readDocs();
        return ok({ state: buildState(docs, await slotTargets(docs)) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal membaca PROMPPANEL.md'));
    }
}

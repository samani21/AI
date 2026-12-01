import { buildState, listTargets, readDocs } from '@/lib/promptStore';
import { errorMessage, fail, ok } from '@/lib/response';

// export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const docs = await readDocs();
        return ok({ state: buildState(docs, listTargets(docs)) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal membaca prompt'));
    }
}

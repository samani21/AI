import { buildState, readDocs } from '@/lib/promptStore';
import { errorMessage, fail, ok } from '@/lib/response';

export async function GET() {
    try {
        return ok({ state: buildState(await readDocs()) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal membaca PROMPPANEL.md'));
    }
}
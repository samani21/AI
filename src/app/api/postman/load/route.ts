import { readBotConfig } from '@/lib/config';
import { assertCollectionPath, listFolders, listRequests, readCollection } from '@/lib/postmanCollection';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { postmanRelPath?: unknown };
        const rel = assertCollectionPath(body.postmanRelPath);
        const config = await readBotConfig();
        const collection = await readCollection(config.repoBe, rel);
        return ok({ requests: await listRequests(collection), folders: listFolders(collection) });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memuat koleksi'));
    }
}

import { readBotConfig } from '@/lib/config';
import { importCollection, listCollectionFiles } from '@/lib/postmanFiles';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface CollectionsRequest {
    action?: unknown;
    text?: unknown;
    fileName?: unknown;
    overwrite?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as CollectionsRequest;
        const config = await readBotConfig();

        if (body.action === 'list') {
            return ok({ collections: await listCollectionFiles(config.repoBe) });
        }

        if (body.action === 'import') {
            if (typeof body.text !== 'string' || body.text.trim() === '') throw new HttpError(400, 'Isi collection kosong.');
            const fileName = typeof body.fileName === 'string' ? body.fileName : '';
            const filePath = await importCollection(config.repoBe, body.text, fileName, body.overwrite === true);
            return ok({
                filePath,
                collections: await listCollectionFiles(config.repoBe),
                message: `Collection diimpor ke ${filePath}.`,
            });
        }

        throw new HttpError(400, 'Aksi tidak dikenal.');
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memproses collection'));
    }
}
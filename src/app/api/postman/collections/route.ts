import { readBotConfig } from '@/lib/config';
import { addRequest } from '@/lib/postmanAdd';
import { importCollection, listCollectionFiles, mergeCollectionFile } from '@/lib/postmanFiles';
import { addFolder } from '@/lib/postmanFolder';
import { removeRequest } from '@/lib/postmanRemove';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface CollectionsRequest {
    action?: unknown;
    text?: unknown;
    fileName?: unknown;
    overwrite?: unknown;
    postmanRelPath?: unknown;
    folderKey?: unknown;
    requestKey?: unknown;
    name?: unknown;
    method?: unknown;
    url?: unknown;
    raw?: unknown;
    headers?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as CollectionsRequest;
        const config = await readBotConfig();

        if (body.action === 'list') {
            return ok({ collections: await listCollectionFiles(config.repoBe) });
        }

        if (body.action === 'add-folder') {
            const added = await addFolder(config.repoBe, {
                postmanRelPath: body.postmanRelPath,
                parentKey: body.folderKey,
                name: body.name,
            });
            return ok({ filePath: added.path, folderKey: added.folderKey, message: added.message });
        }

        if (body.action === 'add-request') {
            const added = await addRequest(config.repoBe, {
                postmanRelPath: body.postmanRelPath,
                folderKey: body.folderKey,
                name: body.name,
                method: body.method,
                url: body.url,
                raw: body.raw,
                headers: body.headers,
            });
            return ok({ filePath: added.path, requestKey: added.requestKey, message: added.message });
        }

        if (body.action === 'delete-request') {
            const removed = await removeRequest(config.repoBe, {
                postmanRelPath: body.postmanRelPath,
                requestKey: body.requestKey,
            });
            return ok({ filePath: removed.path, message: removed.message });
        }

        if (body.action === 'import') {
            if (typeof body.text !== 'string' || body.text.trim() === '') throw new HttpError(400, 'Isi collection kosong.');
            const fileName = typeof body.fileName === 'string' ? body.fileName : '';

            // overwrite = true: berkas sendiri sesuai nama, tidak digabung (perilaku lama). Selain itu digabung.
            if (body.overwrite === true) {
                const filePath = await importCollection(config.repoBe, body.text, fileName, true);
                return ok({
                    filePath,
                    collections: await listCollectionFiles(config.repoBe),
                    message: `Collection ditulis ke ${filePath} (tidak digabung).`,
                });
            }

            const merged = await mergeCollectionFile(config.repoBe, body.text, fileName);
            return ok({
                filePath: merged.path,
                collections: await listCollectionFiles(config.repoBe),
                message: merged.message,
            });
        }

        throw new HttpError(400, 'Aksi tidak dikenal.');
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memproses collection'));
    }
}

import { assertTabId, deleteConnection, findConnection, listConnections, saveConnection } from '@/lib/dbConnections';
import { readSchema } from '@/lib/dbSchema';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface DatabaseRequest {
    action?: string;
    tabId?: unknown;
    id?: unknown;
    connection?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as DatabaseRequest;
        const tabId = assertTabId(body.tabId);

        switch (body.action) {
            case 'list':
                return ok({ connections: await listConnections(tabId) });
            case 'save':
                return ok(await saveConnection(tabId, body.connection));
            case 'delete':
                return ok({ connections: await deleteConnection(tabId, body.id) });
            case 'schema':
                return ok({ schema: await readSchema(await findConnection(tabId, body.id)) });
            default:
                return fail('Aksi tidak dikenal.', 400);
        }
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Permintaan database gagal.'));
    }
}

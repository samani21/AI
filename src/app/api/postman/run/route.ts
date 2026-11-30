import { readBotConfig } from '@/lib/config';
import { assertCollectionPath, parseOverrides } from '@/lib/postmanCollection';
import { runCollectionWithEnv } from '@/lib/postmanRun';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { postmanRelPath?: unknown; overrides?: unknown };
        const rel = assertCollectionPath(body.postmanRelPath);
        const overrides = parseOverrides(body.overrides);

        const config = await readBotConfig();
        return ok({ postman: await runCollectionWithEnv(config, rel, overrides) });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal menjalankan Newman'));
    }
}
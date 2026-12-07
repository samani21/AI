import { readBotConfig } from '@/lib/config';
import { assertCollectionPath, parseOverrides } from '@/lib/postmanCollection';
import { parseEnvName } from '@/lib/postmanEnv';
import { playCollection } from '@/lib/postmanRun';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface RunRequest {
    postmanRelPath?: unknown;
    overrides?: unknown;
    targetKey?: unknown;
    persistVars?: unknown;
    envName?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as RunRequest;
        const rel = assertCollectionPath(body.postmanRelPath);
        const overrides = parseOverrides(body.overrides);
        const targetKey = typeof body.targetKey === 'string' && body.targetKey !== '' ? body.targetKey : undefined;
        const envName = parseEnvName(body.envName);

        const config = await readBotConfig();
        const play = await playCollection(config, rel, overrides, {
            targetKey,
            persistVars: body.persistVars === true,
            envName,
        });
        return ok({ play });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal menjalankan Newman'));
    }
}

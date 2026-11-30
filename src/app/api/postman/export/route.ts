import { readBotConfig } from '@/lib/config';
import {
    assertCollectionPath,
    buildEnvironment,
    loadWithOverrides,
    parseOverrides,
} from '@/lib/postmanCollection';
import { mergeWithConfig, readEnvVars } from '@/lib/postmanEnv';
import { HttpError, errorMessage, fail } from '@/lib/response';

interface ExportRequest {
    postmanRelPath?: unknown;
    overrides?: unknown;
    kind?: unknown;
    includeSecrets?: unknown;
}

const download = (data: object) =>
    new Response(JSON.stringify(data, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as ExportRequest;
        const config = await readBotConfig();

        if (body.kind === 'environment') {
            const vars = mergeWithConfig(config, await readEnvVars());
            return download(buildEnvironment(vars, body.includeSecrets === true));
        }
        if (body.kind !== 'collection') throw new HttpError(400, 'Jenis ekspor tidak dikenal.');

        const rel = assertCollectionPath(body.postmanRelPath);
        const overrides = parseOverrides(body.overrides);
        return download(await loadWithOverrides(config.repoBe, rel, overrides));
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal mengekspor'));
    }
}
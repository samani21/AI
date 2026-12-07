import { parseEnvName, readEnvVars, sanitizeEnvVars, writeEnvVars } from '@/lib/postmanEnv';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { action?: unknown; variables?: unknown; envName?: unknown };
        const envName = parseEnvName(body.envName);

        if (body.action === 'load') return ok({ variables: await readEnvVars(undefined, envName), envName });

        if (body.action === 'save') {
            const variables = sanitizeEnvVars(body.variables);
            await writeEnvVars(variables, undefined, envName);
            const label = envName === 'production' ? 'Production' : 'Local';
            return ok({ variables, envName, message: `${variables.length} variabel env ${label} tersimpan.` });
        }

        throw new HttpError(400, 'Aksi env tidak dikenal.');
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memproses env'));
    }
}

import { readEnvVars, sanitizeEnvVars, writeEnvVars } from '@/lib/postmanEnv';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { action?: unknown; variables?: unknown };

        if (body.action === 'load') return ok({ variables: await readEnvVars() });

        if (body.action === 'save') {
            const variables = sanitizeEnvVars(body.variables);
            await writeEnvVars(variables);
            return ok({ variables, message: `${variables.length} variabel env tersimpan.` });
        }

        throw new HttpError(400, 'Aksi env tidak dikenal.');
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memproses env'));
    }
}
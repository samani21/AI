import { readBotConfig } from '@/lib/config';
import {
    activeEnvTabId,
    parseEnvName,
    readLoginConfig,
    sanitizeLoginConfig,
    writeLoginConfig,
} from '@/lib/postmanEnv';
import { runLogin } from '@/lib/postmanLogin';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface LoginRequest {
    action?: unknown;
    config?: unknown;
    envName?: unknown;
    dryRun?: unknown;
    account?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as LoginRequest;

        if (body.action === 'config') return ok({ config: await readLoginConfig() });

        if (body.action === 'save-config') {
            const config = sanitizeLoginConfig(body.config);
            await writeLoginConfig(config);
            return ok({ config, message: 'Pengaturan login tersimpan.' });
        }

        if (body.action === 'run') {
            const envName = parseEnvName(body.envName);
            const dryRun = body.dryRun === true;
            // Nama akun kosong = akun pertama (atau pengaturan lama tanpa daftar akun).
            const account = typeof body.account === 'string' && body.account.trim() !== '' ? body.account : undefined;
            // Contoh respons boleh memakai pengaturan yang belum disimpan; login sungguhan selalu memakai yang tersimpan.
            const login = dryRun && body.config ? sanitizeLoginConfig(body.config) : await readLoginConfig();
            if (!login) throw new HttpError(400, 'Pengaturan login belum dibuat.');

            const config = await readBotConfig();
            const tabId = await activeEnvTabId();
            return ok(await runLogin(config, tabId, envName, login, dryRun, account));
        }

        throw new HttpError(400, 'Aksi login tidak dikenal.');
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memproses login'));
    }
}

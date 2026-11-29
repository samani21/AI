//src/app/api/test-runner/route.ts
import { exec } from 'child_process';
import { promisify } from 'util';
import { readBotConfig } from '@/lib/config';
import { runNewmanCollection } from '@/lib/newmanRunner';
import { HttpError, fail, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';
import { SEED_COMMAND_REGEX } from '@/lib/claudeParser';
import type { BotConfig, TestMode } from '@/lib/types';

const execAsync = promisify(exec);
const EXEC_OPTIONS = { maxBuffer: 10 * 1024 * 1024, timeout: 5 * 60 * 1000 };
const DEFAULT_SEED = 'npx tsx scripts/seedRoadsUji.ts';

interface RunnerRequest {
    mode: TestMode;
    postmanRelPath?: string;
    seedCommand?: string;
}

async function run(command: string, cwd: string): Promise<string> {
    const { stdout, stderr } = await execAsync(command, { cwd, ...EXEC_OPTIONS });
    return (stdout || stderr).trim();
}

const handlers: Record<TestMode, (req: RunnerRequest, config: BotConfig) => Promise<object>> = {
    async BE_TYPECHECK(_req, config) {
        return { log: (await run('npm run typecheck', config.repoBe)) || 'BE Typecheck lulus tanpa error.' };
    },

    async BE_SEED({ seedCommand }, config) {
        const cmd = seedCommand || DEFAULT_SEED;
        // Perintah datang dari client -> wajib whitelist, jangan pernah exec string mentah.
        if (!SEED_COMMAND_REGEX.test(cmd)) throw new HttpError(400, `Perintah seed tidak valid: ${cmd}`);
        return { log: (await run(cmd, config.repoBe)) || 'Perintah seed selesai.' };
    },

    async BE_POSTMAN({ postmanRelPath }, config) {
        if (!postmanRelPath) {
            throw new HttpError(400, 'File koleksi Postman tidak ditemukan di hasil parse.');
        }
        const collectionPath = resolveInside(config.repoBe, postmanRelPath);
        const postman = await runNewmanCollection(collectionPath, [
            { key: 'baseUrl', value: config.baseUrl },
            { key: 'tokenAdmin', value: config.tokenAdmin },
            { key: 'token', value: config.tokenPlayer },
        ]);
        return { postman };
    },

    async FE_CHECK(_req, config) {
        const typecheck = await run('npm run typecheck', config.repoFe);
        const lint = await run('npm run lint', config.repoFe);
        return { log: `[TYPECHECK]\n${typecheck || 'OK'}\n\n[LINT]\n${lint || 'OK'}` };
    },
};

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as RunnerRequest;
        const handler = handlers[body.mode];
        if (!handler) return fail('Mode uji tidak dikenal.', 400);

        const config = await readBotConfig();
        return ok(await handler(body, config));
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);

        // Error dari child_process membawa stdout/stderr
        const e = err as { stdout?: string; stderr?: string; message?: string };
        return fail(e.message || 'Pengujian gagal', 500, {
            log: `${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim(),
        });
    }
}

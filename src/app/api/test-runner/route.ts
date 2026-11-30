import { exec } from 'child_process';
import { promisify } from 'util';
import { readBotConfig } from '@/lib/config';
import { isSafeCommand } from '@/lib/configSanitize';
import { assertCollectionPath } from '@/lib/postmanCollection';
import { runCollectionWithEnv } from '@/lib/postmanRun';
import { HttpError, fail, ok } from '@/lib/response';
import { SEED_COMMAND_REGEX } from '@/lib/claudeParser';
import type { BotConfig, TestMode } from '@/lib/types';

const execAsync = promisify(exec);
const EXEC_OPTIONS = { maxBuffer: 10 * 1024 * 1024, timeout: 5 * 60 * 1000 };

interface RunnerRequest {
    mode: TestMode;
    repoId?: string;
    postmanRelPath?: string;
    seedCommand?: string;
}

interface ExecError {
    stdout?: string;
    stderr?: string;
    message?: string;
}

/** Error yang membawa log gabungan beberapa perintah. */
class RunnerError extends Error {
    constructor(
        message: string,
        public readonly log: string,
    ) {
        super(message);
    }
}

async function run(command: string, cwd: string): Promise<string> {
    const { stdout, stderr } = await execAsync(command, { cwd, ...EXEC_OPTIONS });
    return (stdout || stderr).trim();
}

const backendRepo = (config: BotConfig) => config.repos.find((r) => r.role === 'backend') ?? config.repos[0];

const handlers: Record<TestMode, (req: RunnerRequest, config: BotConfig) => Promise<object>> = {
    async CHECK({ repoId }, config) {
        const repo = config.repos.find((r) => r.id === repoId);
        if (!repo) throw new HttpError(400, 'Repo tidak ditemukan.');
        if (!repo.path) throw new HttpError(400, `Path repo ${repo.name} belum diisi.`);

        // Perintah hanya dari config tersimpan (bukan dari client) dan divalidasi lagi di sini.
        const commands = repo.checkCommands.filter(isSafeCommand);
        if (commands.length === 0) {
            throw new HttpError(400, `Repo ${repo.name} belum punya perintah cek yang valid (atur di Pengaturan).`);
        }

        const parts: string[] = [];
        for (const cmd of commands) {
            try {
                parts.push(`[${cmd}]\n${(await run(cmd, repo.path)) || 'OK'}`);
            } catch (err: unknown) {
                const e = err as ExecError;
                parts.push(`[${cmd}] GAGAL\n${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim());
                throw new RunnerError(e.message || `Perintah gagal: ${cmd}`, parts.join('\n\n'));
            }
        }
        return { log: parts.join('\n\n') };
    },

    async SEED({ seedCommand, repoId }, config) {
        const repo = config.repos.find((r) => r.id === repoId) ?? backendRepo(config);
        if (!repo?.path) throw new HttpError(400, 'Repo untuk seed belum diatur.');
        if (!seedCommand) throw new HttpError(400, 'Perintah seed tidak ada di jawaban Claude.');
        // Perintah datang dari client -> wajib whitelist, jangan pernah exec string mentah.
        if (!SEED_COMMAND_REGEX.test(seedCommand)) throw new HttpError(400, `Perintah seed tidak valid: ${seedCommand}`);
        return { log: (await run(seedCommand, repo.path)) || 'Perintah seed selesai.' };
    },

    async POSTMAN({ postmanRelPath }, config) {
        if (!postmanRelPath) {
            throw new HttpError(400, 'File koleksi Postman tidak ditemukan di hasil parse.');
        }
        // Env yang sama dengan halaman Postman (postman-env.json + Pengaturan).
        const postman = await runCollectionWithEnv(config, assertCollectionPath(postmanRelPath));
        return { postman };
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
        if (err instanceof RunnerError) return fail(err.message, 500, { log: err.log });

        // Error dari child_process membawa stdout/stderr
        const e = err as ExecError;
        return fail(e.message || 'Pengujian gagal', 500, {
            log: `${e.stdout ?? ''}\n${e.stderr ?? ''}`.trim(),
        });
    }
}
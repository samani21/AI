import { exec } from 'child_process';
import fs from 'fs/promises';
import { promisify } from 'util';
import { readProjects } from '@/lib/config';
import { fail, HttpError, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';
import { classifyCommand, normalizeCommand } from '@/lib/terminalCommand';

const execAsync = promisify(exec);

const TIMEOUT_MS = 5 * 60 * 1000;
const MAX_BUFFER = 10 * 1024 * 1024;
const MAX_LOG_CHARS = 200_000;
const TAB_ID_REGEX = /^p-[a-z0-9]{1,16}$/;

/** Variabel milik bot yang tidak boleh sampai ke proses anak (kata sandi login dan kunci tanda tangan). */
const HIDDEN_ENV = ['NODE_ENV', 'BOT_USERNAME', 'BOT_PASSWORD', 'BOT_AUTH_SECRET'];

/** Penyamaran terbaik-upaya untuk baris keluaran yang tampak seperti rahasia. */
const SECRET_VALUE = /((?:pass(?:word)?|secret|token|api[_-]?key|private[_-]?key|auth[_-]?key)[\w.-]*\s*[=:]\s*)(\S+)/gi;

/** Hanya satu perintah berjalan pada satu waktu. */
let running = false;

interface ExecError {
    code?: number | string;
    killed: boolean;
    stdout: string;
    stderr: string;
    message: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

async function readBody(req: Request): Promise<Record<string, unknown>> {
    try {
        const raw: unknown = await req.json();
        if (isRecord(raw)) return raw;
    } catch {
        /* body rusak: jatuh ke error di bawah */
    }
    throw new HttpError(400, 'Body harus berupa JSON object');
}

function childEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {
        ...process.env,
        NO_COLOR: '1',
        FORCE_COLOR: '0',
        GIT_PAGER: 'cat',
        GIT_TERMINAL_PROMPT: '0',
    };
    const loose: Record<string, string | undefined> = env;
    for (const key of HIDDEN_ENV) delete loose[key];
    return env;
}

function asExecError(err: unknown): ExecError {
    const e: Record<string, unknown> = isRecord(err) ? err : {};
    return {
        code: typeof e.code === 'number' || typeof e.code === 'string' ? e.code : undefined,
        killed: e.killed === true,
        stdout: str(e.stdout),
        stderr: str(e.stderr),
        message: str(e.message),
    };
}

function finishLog(parts: string[]): string {
    const joined = parts
        .map((p) => p.trim())
        .filter((p) => p !== '')
        .join('\n')
        .replace(SECRET_VALUE, '$1***');
    if (!joined) return 'Selesai tanpa keluaran.';
    return joined.length > MAX_LOG_CHARS
        ? `... (dipotong, tampil bagian akhir)\n${joined.slice(-MAX_LOG_CHARS)}`
        : joined;
}

async function execute(command: string, cwd: string) {
    const started = Date.now();
    const pending = execAsync(command, {
        cwd,
        env: childEnv(),
        timeout: TIMEOUT_MS,
        maxBuffer: MAX_BUFFER,
        windowsHide: true,
    });
    // Tidak ada masukan interaktif: tutup stdin supaya perintah yang bertanya tidak menggantung.
    pending.child.stdin?.end();

    try {
        const { stdout, stderr } = await pending;
        return {
            command,
            passed: true,
            exitCode: 0,
            timedOut: false,
            durationMs: Date.now() - started,
            log: finishLog([stdout, stderr]),
        };
    } catch (err: unknown) {
        const e = asExecError(err);
        const timedOut = e.killed;
        const output = [e.stdout, e.stderr];
        if (timedOut) output.push('Dihentikan: melewati batas waktu 5 menit.');
        else if (!e.stdout.trim() && !e.stderr.trim()) output.push(e.message);
        return {
            command,
            passed: false,
            exitCode: typeof e.code === 'number' ? e.code : null,
            timedOut,
            durationMs: Date.now() - started,
            log: finishLog(output),
        };
    }
}

export async function POST(req: Request) {
    try {
        const body = await readBody(req);
        const tabId = str(body.tabId);
        const repoId = str(body.repoId);
        const rawCommand = str(body.command);

        if (!TAB_ID_REGEX.test(tabId)) throw new HttpError(400, 'tabId tidak valid');

        // Perintah datang dari client: wajib lolos aturan di server, bukan hanya di browser.
        const verdict = classifyCommand(rawCommand);
        if (verdict.kind === 'reject') throw new HttpError(400, verdict.reason);

        const snapshot = await readProjects();
        if (!snapshot.tabs.some((t) => t.id === tabId)) throw new HttpError(404, 'Tab tidak ditemukan');
        if (snapshot.activeTabId !== tabId) {
            throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
        }

        const repo = snapshot.config.repos.find((r) => r.id === repoId);
        if (!repo) throw new HttpError(404, 'Repo tidak ditemukan.');
        if (!repo.path) throw new HttpError(400, `Path repo ${repo.name} belum diisi.`);

        if (verdict.kind === 'confirm' && body.confirm !== true) {
            return fail(`Perlu konfirmasi: ${verdict.reason}`, 409, {
                needsConfirm: true,
                confirmReason: verdict.reason,
            });
        }

        const cwd = resolveInside(repo.path, '.');
        const stat = await fs.stat(cwd).catch(() => null);
        if (!stat?.isDirectory()) throw new HttpError(400, 'Folder repo tidak ditemukan di komputer ini.');

        if (running) throw new HttpError(409, 'Masih ada perintah yang berjalan. Tunggu sampai selesai.');
        running = true;
        try {
            return ok(await execute(normalizeCommand(rawCommand), cwd));
        } finally {
            running = false;
        }
    } catch (e: unknown) {
        if (e instanceof HttpError) return fail(e.message, e.status);
        return fail(e instanceof Error ? e.message : 'Terjadi kesalahan di server', 500);
    }
}

import { exec, execFile } from 'child_process';
import fs from 'fs/promises';
import { promisify } from 'util';
import { readProjects } from '@/lib/config';
import { fail, HttpError, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';
import {
    ARTISAN_CACHE_COMMANDS,
    ARTISAN_CACHE_CONFIRM_REASON,
    BUILD_COMMAND,
    CLEAN_NEXT_CONFIRM_REASON,
    CLEAN_NEXT_DIR,
    CLEAN_NEXT_LABEL,
    DEFAULT_BRANCH,
    DEPLOY_LARAVEL_COMMANDS,
    DEPLOY_LARAVEL_CONFIRM_REASON,
    PM2_RESTART_CONFIRM_REASON,
    SECRET_EXCLUDE_PATHS,
    addArgs,
    buildConfirmReason,
    commitArgs,
    parseAction,
    pm2RestartCommand,
    pullArgs,
    pullConfirmReason,
    pushArgs,
    pushConfirmReason,
    validateBranchName,
    validateBuildCommand,
    validateCommitMessage,
    validatePm2Name,
    type AddMode,
    type TerminalAction,
} from '@/lib/terminalActions';
import { classifyCommand, normalizeCommand } from '@/lib/terminalCommand';

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

const TIMEOUT_MS = 5 * 60 * 1000;
const CHECK_IGNORE_TIMEOUT_MS = 30 * 1000;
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

interface ExecResult {
    command: string;
    passed: boolean;
    exitCode: number | null;
    timedOut: boolean;
    durationMs: number;
    log: string;
}

/**
 * Satu langkah proses: perintah lewat shell (aksi run, build, pm2-restart, artisan-cache, dan deploy-laravel), git tanpa shell (commit, push, dan pull),
 * `add` yang argumennya disusun saat dijalankan (tergantung jalur rahasia mana yang sudah di-ignore),
 * atau `clean` yang menghapus satu folder di dalam repo lewat Node (tanpa shell).
 * Langkah shell boleh membawa `env` (variabel tambahan yang dipasang ke proses, bukan ditulis ke baris shell)
 * dan `label` (teks untuk riwayat bila berbeda dari perintahnya).
 */
type Step =
    | { kind: 'shell'; command: string; env?: Readonly<Record<string, string>>; label?: string }
    | { kind: 'git'; args: readonly string[] }
    | { kind: 'add'; mode: AddMode }
    | { kind: 'clean'; relPath: string; label: string };

type RunnableStep = Extract<Step, { kind: 'shell' | 'git' }>;

interface Plan {
    steps: Step[];
    confirmReason: string | null;
    /** True: log semua langkah digabung jadi satu (dipakai artisan-cache dan deploy-laravel). Bila tidak, hanya hasil langkah terakhir. */
    combine?: boolean;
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

function labelOf(step: Step): string {
    if (step.kind === 'shell') return step.label ?? step.command;
    if (step.kind === 'add') return step.mode === 'dot' ? 'git add .' : 'git add -A';
    if (step.kind === 'clean') return step.label;
    const shown = step.args.filter((a, i, all) => a !== '-c' && all[i - 1] !== '-c');
    return `git ${shown.join(' ')}`;
}

function spawnStep(step: RunnableStep, cwd: string) {
    // Variabel tambahan (mis. NODE_ENV untuk build) dipasang setelah penyaringan childEnv, jadi nilai eksplisit dari pemakai tetap berlaku.
    const env = step.kind === 'shell' && step.env ? { ...childEnv(), ...step.env } : childEnv();
    const options = {
        cwd,
        env,
        timeout: TIMEOUT_MS,
        maxBuffer: MAX_BUFFER,
        windowsHide: true,
    };
    return step.kind === 'shell'
        ? execAsync(step.command, options)
        : execFileAsync('git', step.args, { ...options, encoding: 'utf8' as const });
}

async function execute(step: RunnableStep, cwd: string, command: string): Promise<ExecResult> {
    const started = Date.now();
    const pending = spawnStep(step, cwd);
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

/**
 * Hapus satu folder di dalam repo lewat Node (setara `rm -rf`, tanpa shell). Path dikunci ke repo lewat `resolveInside`.
 * Folder yang tidak ada dianggap lulus. Symlink atau berkas biasa tidak dihapus.
 */
async function removeDir(step: Extract<Step, { kind: 'clean' }>, cwd: string): Promise<ExecResult> {
    const started = Date.now();
    const finish = (passed: boolean, log: string): ExecResult => ({
        command: step.label,
        passed,
        exitCode: passed ? 0 : 1,
        timedOut: false,
        durationMs: Date.now() - started,
        log,
    });

    try {
        const target = resolveInside(cwd, step.relPath);
        const info = await fs.lstat(target).catch(() => null);
        if (!info) return finish(true, `${step.relPath} tidak ada, tidak ada yang dihapus.`);
        if (!info.isDirectory()) return finish(false, `${step.relPath} bukan folder biasa, jadi tidak dihapus.`);
        await fs.rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
        return finish(true, `${step.relPath} dihapus.`);
    } catch (err: unknown) {
        return finish(false, finishLog([err instanceof Error ? err.message : 'Gagal menghapus folder.']));
    }
}

/** True bila git menganggap jalur ini sudah ada di .gitignore (`git check-ignore` kode keluar 0). */
async function isIgnored(cwd: string, relPath: string): Promise<boolean> {
    try {
        await execFileAsync('git', ['check-ignore', '-q', '--', relPath], {
            cwd,
            env: childEnv(),
            timeout: CHECK_IGNORE_TIMEOUT_MS,
            windowsHide: true,
        });
        return true;
    } catch {
        return false;
    }
}

/** Jalur rahasia yang BELUM di-ignore: hanya ini yang perlu dikecualikan dari `git add`. */
async function unignoredSecretPaths(cwd: string): Promise<string[]> {
    const flags = await Promise.all(SECRET_EXCLUDE_PATHS.map((p) => isIgnored(cwd, p)));
    return SECRET_EXCLUDE_PATHS.filter((_, i) => !flags[i]);
}

async function resolveStep(step: Exclude<Step, { kind: 'clean' }>, cwd: string): Promise<RunnableStep> {
    if (step.kind !== 'add') return step;
    return { kind: 'git', args: addArgs(step.mode, await unignoredSecretPaths(cwd)) };
}

/**
 * Jalankan langkah berurutan; berhenti di langkah pertama yang gagal.
 * Tanpa `combine`: kembalikan hasil langkah terakhir yang dijalankan (perilaku lama).
 * Dengan `combine`: log semua langkah yang sudah jalan digabung, durasi dijumlahkan.
 */
async function runSteps(steps: Step[], cwd: string, combine: boolean): Promise<ExecResult> {
    let result: ExecResult | undefined;
    const sections: string[] = [];
    const labels: string[] = [];
    let totalMs = 0;

    const merged = (last: ExecResult, stoppedEarly: boolean): ExecResult => {
        if (stoppedEarly) {
            sections.push(`Berhenti: ${last.command} gagal, perintah berikutnya tidak dijalankan.`);
        }
        return {
            ...last,
            command: labels.join(', '),
            durationMs: totalMs,
            log: sections.join('\n\n'),
        };
    };

    for (const step of steps) {
        result =
            step.kind === 'clean'
                ? await removeDir(step, cwd)
                : await execute(await resolveStep(step, cwd), cwd, labelOf(step));
        totalMs += result.durationMs;
        labels.push(result.command);
        sections.push(`$ ${result.command}\n${result.log}`);
        if (!result.passed) return combine ? merged(result, true) : result;
    }
    if (!result) throw new HttpError(500, 'Tidak ada langkah untuk dijalankan.');
    return combine ? merged(result, false) : result;
}

/** Susun langkah dan alasan konfirmasi. Semua isian dari client diperiksa ulang di sini. */
function planFor(action: TerminalAction, body: Record<string, unknown>): Plan {
    if (action === 'clean-next') {
        // Folder dan label tetap di server: tidak ada isian dari client yang menentukan apa yang dihapus.
        return {
            steps: [{ kind: 'clean', relPath: CLEAN_NEXT_DIR, label: CLEAN_NEXT_LABEL }],
            confirmReason: CLEAN_NEXT_CONFIRM_REASON,
        };
    }
    if (action === 'build') {
        // `buildCommand` kosong dibaca `npm run build` supaya client lama tetap jalan.
        const rawBuild = str(body.buildCommand);
        const checked = validateBuildCommand(rawBuild.trim() === '' ? BUILD_COMMAND : rawBuild);
        if (!checked.ok) throw new HttpError(400, checked.reason);
        // Kata perintah sudah dibatasi ke huruf, angka, dan : @ . / = _ -. Variabel di depan tidak ikut ke baris shell:
        // dipasang lewat opsi `env` proses, jadi jalan sama di Windows dan Linux.
        return {
            steps: [{ kind: 'shell', command: checked.command, env: checked.env, label: checked.display }],
            confirmReason: buildConfirmReason(checked.display),
        };
    }
    if (action === 'deploy-laravel') {
        // Daftar perintah tetap di server (semua `sudo -n`): tidak ada isian dari client yang ikut ke shell.
        return {
            steps: DEPLOY_LARAVEL_COMMANDS.map((command): Step => ({ kind: 'shell', command })),
            confirmReason: DEPLOY_LARAVEL_CONFIRM_REASON,
            combine: true,
        };
    }
    if (action === 'artisan-cache') {
        // Daftar perintah tetap di server: tidak ada isian dari client yang ikut ke shell.
        return {
            steps: ARTISAN_CACHE_COMMANDS.map((command): Step => ({ kind: 'shell', command })),
            confirmReason: ARTISAN_CACHE_CONFIRM_REASON,
            combine: true,
        };
    }
    if (action === 'push') {
        // `branch` kosong dibaca main supaya client lama tetap jalan.
        const checked = validateBranchName(str(body.branch).trim() === '' ? DEFAULT_BRANCH : str(body.branch));
        if (!checked.ok) throw new HttpError(400, checked.reason);
        return {
            steps: [{ kind: 'git', args: pushArgs(checked.branch) }],
            confirmReason: pushConfirmReason(checked.branch),
        };
    }
    if (action === 'pull') {
        const checked = validateBranchName(str(body.branch));
        if (!checked.ok) throw new HttpError(400, checked.reason);
        return {
            steps: [{ kind: 'git', args: pullArgs(checked.branch) }],
            confirmReason: pullConfirmReason(checked.branch),
        };
    }
    if (action === 'pm2-restart') {
        // Nama sudah dibatasi ke huruf, angka, titik, garis bawah, dan tanda hubung, jadi aman lewat shell
        // (shell dibutuhkan supaya pm2.cmd di Windows tetap terbaca).
        const checked = validatePm2Name(str(body.processName));
        if (!checked.ok) throw new HttpError(400, checked.reason);
        return {
            steps: [{ kind: 'shell', command: pm2RestartCommand(checked.name) }],
            confirmReason: PM2_RESTART_CONFIRM_REASON,
        };
    }
    if (action === 'add') {
        return { steps: [{ kind: 'add', mode: 'dot' }], confirmReason: null };
    }
    if (action === 'commit') {
        const checked = validateCommitMessage(str(body.message));
        if (!checked.ok) throw new HttpError(400, checked.reason);
        return {
            steps: [
                { kind: 'add', mode: 'all' },
                { kind: 'git', args: commitArgs(checked.message) },
            ],
            confirmReason: null,
        };
    }
    const rawCommand = str(body.command);
    const verdict = classifyCommand(rawCommand);
    if (verdict.kind === 'reject') throw new HttpError(400, verdict.reason);
    return {
        steps: [{ kind: 'shell', command: normalizeCommand(rawCommand) }],
        confirmReason: verdict.kind === 'confirm' ? verdict.reason : null,
    };
}

export async function POST(req: Request) {
    try {
        const body = await readBody(req);
        const tabId = str(body.tabId);
        const repoId = str(body.repoId);

        if (!TAB_ID_REGEX.test(tabId)) throw new HttpError(400, 'tabId tidak valid');

        const action = parseAction(body.action);
        if (!action) throw new HttpError(400, 'action tidak dikenal');

        const plan = planFor(action, body);

        const snapshot = await readProjects();
        if (!snapshot.tabs.some((t) => t.id === tabId)) throw new HttpError(404, 'Tab tidak ditemukan');
        if (snapshot.activeTabId !== tabId) {
            throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
        }

        const repo = snapshot.config.repos.find((r) => r.id === repoId);
        if (!repo) throw new HttpError(404, 'Repo tidak ditemukan.');
        if (!repo.path) throw new HttpError(400, `Path repo ${repo.name} belum diisi.`);

        if (plan.confirmReason !== null && body.confirm !== true) {
            return fail(`Perlu konfirmasi: ${plan.confirmReason}`, 409, {
                needsConfirm: true,
                confirmReason: plan.confirmReason,
            });
        }

        const cwd = resolveInside(repo.path, '.');
        const stat = await fs.stat(cwd).catch(() => null);
        if (!stat?.isDirectory()) throw new HttpError(400, 'Folder repo tidak ditemukan di komputer ini.');

        if (running) throw new HttpError(409, 'Masih ada perintah yang berjalan. Tunggu sampai selesai.');
        running = true;
        try {
            return ok(await runSteps(plan.steps, cwd, plan.combine === true));
        } finally {
            running = false;
        }
    } catch (e: unknown) {
        if (e instanceof HttpError) return fail(e.message, e.status);
        return fail(e instanceof Error ? e.message : 'Terjadi kesalahan di server', 500);
    }
}

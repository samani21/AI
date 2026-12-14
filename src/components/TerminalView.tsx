'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import {
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Copy,
    Download,
    FolderX,
    GitCommit,
    Hammer,
    Layers,
    Loader2,
    Play,
    Plus,
    RotateCw,
    Rocket,
    Trash2,
    Upload,
    XCircle,
} from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { ProjectTabs } from '@/components/ProjectTabs';
import { TerminalConfirm } from '@/components/TerminalConfirm';
import { Toast, useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, TextInput } from '@/components/ui/Field';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useTerminal } from '@/hooks/useTerminal';
import {
    ADD_COMMAND,
    ARTISAN_CACHE_CONFIRM_REASON,
    ARTISAN_CACHE_LABEL,
    BRANCH_NAME_MAX,
    BUILD_COMMAND,
    BUILD_COMMAND_MAX,
    CLEAN_NEXT_CONFIRM_REASON,
    CLEAN_NEXT_LABEL,
    COMMIT_MESSAGE_MAX,
    DEFAULT_BRANCH,
    DEPLOY_LARAVEL_CONFIRM_REASON,
    DEPLOY_LARAVEL_LABEL,
    PM2_DEFAULT_PROCESS,
    PM2_NAME_MAX,
    PM2_RESTART_CONFIRM_REASON,
    buildConfirmReason,
    pm2RestartCommand,
    pullCommand,
    pullConfirmReason,
    pushCommand,
    pushConfirmReason,
    validateBranchName,
    validateBuildCommand,
    validateCommitMessage,
    validatePm2Name,
    type TerminalJob,
} from '@/lib/terminalActions';
import { classifyCommand, normalizeCommand } from '@/lib/terminalCommand';
import type { TerminalEntry } from '@/lib/terminalTypes';
import type { BotConfig, RepoConfig, RepoStack } from '@/lib/types';

const BASE_PRESETS: Record<RepoStack, string[]> = {
    node: ['npm run typecheck', 'npm run lint', 'git status'],
    laravel: ['composer validate', 'php artisan route:list', 'php vendor/bin/pint --test', 'git status'],
    php: ['composer validate', 'php vendor/bin/pint --test', 'git status'],
    other: ['git status'],
};

const STATUS_LABEL: Record<TerminalEntry['status'], string> = {
    berjalan: 'Berjalan',
    selesai: 'Selesai',
    gagal: 'Gagal',
    ditolak: 'Ditolak',
};

/** Kunci localStorage untuk isian yang diingat (satu nilai untuk browser ini). */
const PM2_NAME_KEY = 'bot-terminal-pm2-name';
const PUSH_BRANCH_KEY = 'bot-terminal-push-branch';
const PULL_BRANCH_KEY = 'bot-terminal-pull-branch';
const BUILD_COMMAND_KEY = 'bot-terminal-build-command';

function readStored(key: string, fallback: string): string {
    if (typeof window === 'undefined') return fallback;
    try {
        return window.localStorage.getItem(key) ?? fallback;
    } catch {
        return fallback;
    }
}

function saveStored(key: string, value: string): void {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        /* penyimpanan ditolak browser: isian tetap dipakai di halaman ini */
    }
}

/** Perintah cek milik repo ditambah beberapa perintah umum; yang pasti ditolak tidak ditampilkan. */
function presetsFor(repo: RepoConfig): string[] {
    const all = [...repo.checkCommands, ...BASE_PRESETS[repo.stack]];
    return [...new Set(all)].filter((c) => classifyCommand(c).kind !== 'reject').slice(0, 8);
}

function metaOf(entry: TerminalEntry): string {
    const parts = [entry.repoId, STATUS_LABEL[entry.status]];
    if (entry.status !== 'berjalan' && entry.exitCode !== null) parts.push(`kode keluar ${entry.exitCode}`);
    if (entry.timedOut) parts.push('melewati batas waktu');
    if (entry.durationMs !== null) parts.push(`${(entry.durationMs / 1000).toFixed(1)} dtk`);
    return parts.join(' · ');
}

function StatusIcon({ status }: { status: TerminalEntry['status'] }) {
    if (status === 'berjalan') return <Loader2 className="size-4 animate-spin text-sun" aria-hidden />;
    if (status === 'selesai') return <CheckCircle2 className="size-4 text-pass" aria-hidden />;
    return <XCircle className="size-4 text-fail" aria-hidden />;
}

interface EntryProps {
    entry: TerminalEntry;
    open: boolean;
    onToggle: () => void;
    onCopy: () => void;
}

function EntryCard({ entry, open, onToggle, onCopy }: EntryProps) {
    return (
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-ink/40">
            <div className="flex items-start gap-2 p-3 sm:p-4">
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={onToggle}
                    className="flex min-h-10 min-w-0 flex-1 items-start gap-3 text-left"
                >
                    <span className="mt-0.5 shrink-0">
                        <StatusIcon status={entry.status} />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-mono text-sm break-all text-fg">{entry.command}</span>
                        <span className="mt-1 block text-xs text-muted">{metaOf(entry)}</span>
                    </span>
                    {open ? (
                        <ChevronUp className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    ) : (
                        <ChevronDown className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    )}
                </button>
                <Button
                    size="sm"
                    aria-label="Salin log"
                    icon={<Copy className="size-3.5" aria-hidden />}
                    disabled={entry.status === 'berjalan' || !entry.log}
                    onClick={onCopy}
                >
                    <span className="hidden sm:inline">Salin log</span>
                </Button>
            </div>
            {open && (
                <pre className="border-t border-line bg-ink/60 p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-fg sm:max-h-96 sm:overflow-auto sm:p-4">
                    {entry.status === 'berjalan' ? 'Sedang berjalan...' : entry.log}
                </pre>
            )}
        </section>
    );
}

interface PendingRun {
    repoId: string;
    repoName: string;
    job: TerminalJob;
    reason: string;
}

interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif: riwayat terminal terpisah untuk tiap tab. */
    tabId: string;
    tabsBar: ReactNode;
}

function TerminalWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const t = useTerminal(tabId);
    const { toast, show } = useToast();
    const [repoId, setRepoId] = useState(config.repos[0]?.id ?? '');
    const [command, setCommand] = useState('');
    const [commitMessage, setCommitMessage] = useState('');
    const [pm2Name, setPm2Name] = useState(() => readStored(PM2_NAME_KEY, PM2_DEFAULT_PROCESS));
    const [pushBranch, setPushBranch] = useState(() => readStored(PUSH_BRANCH_KEY, DEFAULT_BRANCH));
    const [pullBranch, setPullBranch] = useState(() => readStored(PULL_BRANCH_KEY, DEFAULT_BRANCH));
    const [buildCommand, setBuildCommand] = useState(() => readStored(BUILD_COMMAND_KEY, BUILD_COMMAND));
    const [pending, setPending] = useState<PendingRun | null>(null);
    const [openMap, setOpenMap] = useState<Record<number, boolean>>({});
    /** Kartu "Git dan build" tertutup saat halaman dibuka dan bisa dibuka-tutup; isiannya tidak hilang karena hanya disembunyikan. */
    const [gitOpen, setGitOpen] = useState(false);

    const repo = config.repos.find((r) => r.id === repoId) ?? config.repos[0];
    const verdict = command.trim() ? classifyCommand(command) : null;
    const canRun = repo !== undefined && verdict !== null && verdict.kind !== 'reject' && !t.busy;
    const commitCheck = validateCommitMessage(commitMessage);
    const pm2Check = validatePm2Name(pm2Name);
    const pushCheck = validateBranchName(pushBranch);
    const pullCheck = validateBranchName(pullBranch);
    const buildCheck = validateBuildCommand(buildCommand);
    /** Tombol Deploy Laravel hanya untuk repo PHP, supaya tidak salah klik di repo Node. */
    const showDeploy = repo !== undefined && (repo.stack === 'laravel' || repo.stack === 'php');

    /** Aksi yang perlu konfirmasi membuka dialog dulu; yang lain langsung jalan. */
    const launch = (job: TerminalJob, reason: string | null) => {
        if (!repo || t.busy) return;
        if (reason !== null) {
            setPending({ repoId: repo.id, repoName: repo.name, job, reason });
            return;
        }
        void t.run(repo.id, job, false);
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (!repo || !canRun) return;
        const result = classifyCommand(command);
        if (result.kind === 'reject') return;
        launch(
            { action: 'run', command: normalizeCommand(command) },
            result.kind === 'confirm' ? result.reason : null,
        );
    };

    const addAll = async () => {
        if (!repo || t.busy) return;
        const passed = await t.run(repo.id, { action: 'add', command: ADD_COMMAND }, false);
        if (passed) show('git add . selesai.');
    };

    const submitCommit = async (e: FormEvent) => {
        e.preventDefault();
        if (!repo || !commitCheck.ok || t.busy) return;
        const message = commitCheck.message;
        const passed = await t.run(
            repo.id,
            { action: 'commit', command: `git commit -m "${message}"`, message },
            false,
        );
        if (passed) {
            setCommitMessage('');
            show('Commit berhasil.');
        }
    };

    const changePm2Name = (value: string) => {
        setPm2Name(value);
        saveStored(PM2_NAME_KEY, value);
    };

    const changePushBranch = (value: string) => {
        setPushBranch(value);
        saveStored(PUSH_BRANCH_KEY, value);
    };

    const changePullBranch = (value: string) => {
        setPullBranch(value);
        saveStored(PULL_BRANCH_KEY, value);
    };

    const changeBuildCommand = (value: string) => {
        setBuildCommand(value);
        saveStored(BUILD_COMMAND_KEY, value);
    };

    const restartPm2 = () => {
        if (!pm2Check.ok) return;
        launch(
            { action: 'pm2-restart', command: pm2RestartCommand(pm2Check.name), processName: pm2Check.name },
            PM2_RESTART_CONFIRM_REASON,
        );
    };

    const pushNow = () => {
        if (!pushCheck.ok) return;
        launch(
            { action: 'push', command: pushCommand(pushCheck.branch), branch: pushCheck.branch },
            pushConfirmReason(pushCheck.branch),
        );
    };

    const pullNow = () => {
        if (!pullCheck.ok) return;
        launch(
            { action: 'pull', command: pullCommand(pullCheck.branch), branch: pullCheck.branch },
            pullConfirmReason(pullCheck.branch),
        );
    };

    const buildNow = () => {
        if (!buildCheck.ok) return;
        launch(
            { action: 'build', command: buildCheck.display, buildCommand: buildCheck.display },
            buildConfirmReason(buildCheck.display),
        );
    };

    const cleanNext = () => {
        launch({ action: 'clean-next', command: CLEAN_NEXT_LABEL }, CLEAN_NEXT_CONFIRM_REASON);
    };

    const rebuildCache = () => {
        launch({ action: 'artisan-cache', command: ARTISAN_CACHE_LABEL }, ARTISAN_CACHE_CONFIRM_REASON);
    };

    const deployLaravel = () => {
        launch({ action: 'deploy-laravel', command: DEPLOY_LARAVEL_LABEL }, DEPLOY_LARAVEL_CONFIRM_REASON);
    };

    const confirmRun = async () => {
        if (!pending) return;
        const p = pending;
        setPending(null);
        const passed = await t.run(p.repoId, p.job, true);
        if (!passed) return;
        if (p.job.action === 'pm2-restart') show('PM2 restart selesai.');
        if (p.job.action === 'push') show('Push selesai.');
        if (p.job.action === 'pull') show('Pull selesai.');
        if (p.job.action === 'build') show('Build selesai.');
        if (p.job.action === 'clean-next') show('Folder .next selesai dihapus.');
        if (p.job.action === 'artisan-cache') show('Cache Laravel selesai dibangun ulang.');
        if (p.job.action === 'deploy-laravel') show('Deploy Laravel selesai.');
    };

    const copyLog = async (entry: TerminalEntry) => {
        try {
            await navigator.clipboard.writeText(entry.log);
            show('Log disalin.');
        } catch {
            show('Gagal menyalin.', 'error');
        }
    };

    const toggle = (id: number, current: boolean) => setOpenMap((prev) => ({ ...prev, [id]: !current }));

    const clearAll = () => {
        t.clear();
        setOpenMap({});
    };

    return (
        <div className="min-h-dvh">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
                {repo && (
                    <Card
                        title="Git dan build"
                        actions={
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-expanded={gitOpen}
                                aria-controls="terminal-git-panel"
                                icon={
                                    gitOpen ? (
                                        <ChevronUp className="size-3.5" aria-hidden />
                                    ) : (
                                        <ChevronDown className="size-3.5" aria-hidden />
                                    )
                                }
                                onClick={() => setGitOpen((prev) => !prev)}
                            >
                                {gitOpen ? 'Tutup' : 'Buka'}
                            </Button>
                        }
                    >
                        <div id="terminal-git-panel" className={gitOpen ? 'space-y-5' : 'hidden'}>
                            <div className="min-w-0">
                                <p className="mb-2 text-xs text-muted">
                                    git add . men-stage semua perubahan di repo yang dipilih, tanpa .env dan berkas
                                    rahasia bot.
                                </p>
                                <Button
                                    size="md"
                                    disabled={t.busy}
                                    icon={<Plus className="size-4" aria-hidden />}
                                    className="w-full font-mono sm:w-auto"
                                    onClick={() => void addAll()}
                                >
                                    git add .
                                </Button>
                            </div>

                            <form
                                onSubmit={(e) => void submitCommit(e)}
                                className="space-y-3 border-t border-line pt-4"
                            >
                                <Field
                                    label="Pesan commit"
                                    htmlFor="terminal-commit-message"
                                    hint="Commit menjalankan git add -A (tanpa .env dan berkas rahasia bot), lalu git commit dengan pesan ini di repo yang dipilih. Tombol git add . di atas tidak wajib dipakai dulu."
                                >
                                    <TextInput
                                        id="terminal-commit-message"
                                        value={commitMessage}
                                        maxLength={COMMIT_MESSAGE_MAX}
                                        placeholder="feat: tambah tombol git di terminal"
                                        onChange={(e) => setCommitMessage(e.target.value)}
                                    />
                                    {!commitCheck.ok && commitMessage.trim() !== '' && (
                                        <p className="mt-1.5 text-xs text-fail">{commitCheck.reason}</p>
                                    )}
                                </Field>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="md"
                                    disabled={!commitCheck.ok || t.busy}
                                    icon={<GitCommit className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                >
                                    Commit
                                </Button>
                            </form>

                            <div className="min-w-0 space-y-3 border-t border-line pt-4">
                                <Field
                                    label="Cabang push"
                                    htmlFor="terminal-push-branch"
                                    hint="Push mengirim commit ke origin dengan nama cabang ini dan meminta konfirmasi dulu. Cabang terakhir diingat di browser ini."
                                >
                                    <TextInput
                                        id="terminal-push-branch"
                                        className="font-mono"
                                        value={pushBranch}
                                        maxLength={BRANCH_NAME_MAX}
                                        placeholder={DEFAULT_BRANCH}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        onChange={(e) => changePushBranch(e.target.value)}
                                    />
                                    {pushCheck.ok ? (
                                        <p className="mt-1.5 font-mono text-xs break-all text-muted">
                                            Perintah: {pushCommand(pushCheck.branch)}
                                        </p>
                                    ) : (
                                        <p className="mt-1.5 text-xs text-fail">{pushCheck.reason}</p>
                                    )}
                                </Field>
                                <Button
                                    size="md"
                                    disabled={!pushCheck.ok || t.busy}
                                    icon={<Upload className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                    onClick={pushNow}
                                >
                                    Push
                                </Button>
                            </div>

                            <div className="min-w-0 space-y-3 border-t border-line pt-4">
                                <Field
                                    label="Cabang pull"
                                    htmlFor="terminal-pull-branch"
                                    hint="Pull mengambil commit dari origin cabang ini ke cabang yang sedang aktif, hanya bila bisa digabung lurus, dan meminta konfirmasi dulu. Cabang terakhir diingat di browser ini."
                                >
                                    <TextInput
                                        id="terminal-pull-branch"
                                        className="font-mono"
                                        value={pullBranch}
                                        maxLength={BRANCH_NAME_MAX}
                                        placeholder={DEFAULT_BRANCH}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        onChange={(e) => changePullBranch(e.target.value)}
                                    />
                                    {pullCheck.ok ? (
                                        <p className="mt-1.5 font-mono text-xs break-all text-muted">
                                            Perintah: {pullCommand(pullCheck.branch)}
                                        </p>
                                    ) : (
                                        <p className="mt-1.5 text-xs text-fail">{pullCheck.reason}</p>
                                    )}
                                </Field>
                                <Button
                                    size="md"
                                    disabled={!pullCheck.ok || t.busy}
                                    icon={<Download className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                    onClick={pullNow}
                                >
                                    Pull
                                </Button>
                            </div>

                            <div className="min-w-0 space-y-3 border-t border-line pt-4">
                                <Field
                                    label="Perintah build"
                                    htmlFor="terminal-build-command"
                                    hint="Build menjalankan perintah ini di repo yang dipilih dan meminta konfirmasi dulu. Boleh npm run <skrip>, pnpm build, composer run <skrip>, atau npx next build, dan boleh diawali NODE_ENV, NEXT_TELEMETRY_DISABLED, atau NEXT_PUBLIC_*. Perintah terakhir diingat di browser ini."
                                >
                                    <TextInput
                                        id="terminal-build-command"
                                        className="font-mono"
                                        value={buildCommand}
                                        maxLength={BUILD_COMMAND_MAX}
                                        placeholder={BUILD_COMMAND}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        onChange={(e) => changeBuildCommand(e.target.value)}
                                    />
                                    {buildCheck.ok ? (
                                        <p className="mt-1.5 font-mono text-xs break-all text-muted">
                                            Perintah: {buildCheck.display}
                                        </p>
                                    ) : (
                                        <p className="mt-1.5 text-xs text-fail">{buildCheck.reason}</p>
                                    )}
                                </Field>
                                <Button
                                    size="md"
                                    disabled={!buildCheck.ok || t.busy}
                                    icon={<Hammer className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                    onClick={buildNow}
                                >
                                    Build proyek
                                </Button>
                            </div>

                            <div className="min-w-0 space-y-2 border-t border-line pt-4">
                                <p className="text-xs text-muted">
                                    Hapus folder .next di repo yang dipilih (setara{' '}
                                    <span className="font-mono">{CLEAN_NEXT_LABEL}</span>) lalu meminta konfirmasi
                                    dulu. Hentikan server dev repo itu lebih dulu, dan jalankan Build atau dev lagi
                                    sesudahnya.
                                </p>
                                <Button
                                    size="md"
                                    disabled={t.busy}
                                    icon={<FolderX className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                    onClick={cleanNext}
                                >
                                    Hapus folder .next
                                </Button>
                            </div>

                            <div className="min-w-0 space-y-3 border-t border-line pt-4">
                                <Field
                                    label="Nama proses PM2"
                                    htmlFor="terminal-pm2-name"
                                    hint="Restart PM2 menjalankan pm2 restart dengan nama proses ini dan meminta konfirmasi dulu. Nama terakhir diingat di browser ini."
                                >
                                    <TextInput
                                        id="terminal-pm2-name"
                                        className="font-mono"
                                        value={pm2Name}
                                        maxLength={PM2_NAME_MAX}
                                        placeholder={PM2_DEFAULT_PROCESS}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        onChange={(e) => changePm2Name(e.target.value)}
                                    />
                                    {pm2Check.ok ? (
                                        <p className="mt-1.5 font-mono text-xs break-all text-muted">
                                            Perintah: {pm2RestartCommand(pm2Check.name)}
                                        </p>
                                    ) : (
                                        <p className="mt-1.5 text-xs text-fail">{pm2Check.reason}</p>
                                    )}
                                </Field>
                                <Button
                                    size="md"
                                    disabled={!pm2Check.ok || t.busy}
                                    icon={<RotateCw className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                    onClick={restartPm2}
                                >
                                    Restart PM2
                                </Button>
                            </div>

                            {showDeploy && (
                                <div className="min-w-0 space-y-2 border-t border-line pt-4">
                                    <p className="text-xs text-muted">
                                        Deploy Laravel di VPS dengan satu klik: migrate --force, optimize:clear,
                                        config:cache, route:cache, view:cache, queue:restart, chown storage dan
                                        bootstrap/cache, reload php8.3-fpm, lalu migrate:status, route:list, dan
                                        app:check-production. Semua lewat sudo tanpa kata sandi, berhenti di perintah
                                        pertama yang gagal, meminta konfirmasi dulu, dan log-nya jadi satu di riwayat.
                                    </p>
                                    <Button
                                        size="md"
                                        variant="primary"
                                        disabled={t.busy}
                                        icon={<Rocket className="size-4" aria-hidden />}
                                        className="w-full sm:w-auto"
                                        onClick={deployLaravel}
                                    >
                                        Deploy Laravel
                                    </Button>
                                </div>
                            )}
                        </div>
                    </Card>
                )}

                <Card title="Terminal">
                    {!repo ? (
                        <p className="text-sm text-muted">
                            Project ini belum punya repo. Atur repo di Pengaturan halaman Orkestrator dulu.
                        </p>
                    ) : (
                        <form onSubmit={submit} className="space-y-4">
                            <div className="min-w-0">
                                <p className="mb-1.5 text-sm font-medium text-fg">Repo</p>
                                <div role="group" aria-label="Repo" className="flex flex-wrap gap-2">
                                    {config.repos.map((r) => (
                                        <Button
                                            key={r.id}
                                            size="sm"
                                            variant={r.id === repo.id ? 'primary' : 'secondary'}
                                            aria-pressed={r.id === repo.id}
                                            onClick={() => setRepoId(r.id)}
                                        >
                                            {r.name}
                                        </Button>
                                    ))}
                                </div>
                                <p className="mt-1.5 font-mono text-xs break-all text-muted">{repo.path || '(path belum diisi)'}</p>
                            </div>

                            <Field
                                label="Perintah"
                                htmlFor="terminal-command"
                                hint="Hanya npm, npx, node, composer, php artisan, php vendor/bin/pint, dan git. Tanpa &&, ;, |, atau >."
                            >
                                <TextInput
                                    id="terminal-command"
                                    className="font-mono"
                                    value={command}
                                    placeholder="npm run typecheck"
                                    onChange={(e) => setCommand(e.target.value)}
                                />
                                {verdict?.kind === 'reject' && (
                                    <p className="mt-1.5 text-xs text-fail">{verdict.reason}</p>
                                )}
                                {verdict?.kind === 'confirm' && (
                                    <p className="mt-1.5 text-xs text-muted">Perlu konfirmasi: {verdict.reason}</p>
                                )}
                            </Field>

                            <div className="flex flex-col gap-3">
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="md"
                                    loading={t.busy}
                                    disabled={!canRun}
                                    icon={<Play className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto sm:self-start"
                                >
                                    Jalankan
                                </Button>

                                <div className="min-w-0">
                                    <p className="mb-1.5 text-xs text-muted">Perintah cepat (hanya mengisi isian)</p>
                                    <div className="flex flex-wrap gap-2">
                                        {presetsFor(repo).map((preset) => (
                                            <Button
                                                key={preset}
                                                size="sm"
                                                className="max-w-full font-mono"
                                                onClick={() => setCommand(preset)}
                                            >
                                                {preset}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="min-w-0 space-y-2 border-t border-line pt-4">
                                <p className="text-xs text-muted">
                                    Cache Laravel: menjalankan php artisan optimize:clear, config:cache, route:cache,
                                    lalu view:cache berurutan di repo yang dipilih, berhenti bila satu gagal, dan
                                    meminta konfirmasi dulu. Log keempatnya jadi satu di riwayat.
                                </p>
                                <Button
                                    type="button"
                                    size="md"
                                    disabled={t.busy}
                                    icon={<Layers className="size-4" aria-hidden />}
                                    className="w-full sm:w-auto"
                                    onClick={rebuildCache}
                                >
                                    Bangun ulang cache
                                </Button>
                            </div>
                        </form>
                    )}
                </Card>

                <Card
                    title="Riwayat dan log"
                    actions={
                        <Button
                            size="sm"
                            variant="ghost"
                            icon={<Trash2 className="size-3.5" aria-hidden />}
                            disabled={t.busy || t.entries.length === 0}
                            onClick={clearAll}
                        >
                            Bersihkan riwayat
                        </Button>
                    }
                >
                    {t.entries.length === 0 ? (
                        <p className="text-sm text-muted">
                            Belum ada perintah dijalankan. Keluaran tiap perintah tampil di sini setelah selesai.
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {t.entries.map((entry, index) => {
                                const open = openMap[entry.id] ?? index === 0;
                                return (
                                    <EntryCard
                                        key={entry.id}
                                        entry={entry}
                                        open={open}
                                        onToggle={() => toggle(entry.id, open)}
                                        onCopy={() => void copyLog(entry)}
                                    />
                                );
                            })}
                            <p className="text-xs text-muted">
                                Riwayat hanya disimpan di halaman ini (maksimal 20) dan hilang saat refresh atau pindah tab.
                            </p>
                        </div>
                    )}
                </Card>
            </main>

            {pending && (
                <TerminalConfirm
                    command={pending.job.command}
                    reason={pending.reason}
                    repoName={pending.repoName}
                    onCancel={() => setPending(null)}
                    onConfirm={() => void confirmRun()}
                />
            )}
            <Toast toast={toast} />
        </div>
    );
}

export function TerminalView() {
    const { config, loaded, tabs, activeTabId, tabBusy, addTab, switchTab, renameTab, closeTab } = useBotConfig();

    if (!loaded) {
        return <div className="grid min-h-dvh place-items-center text-sm text-muted">Memuat...</div>;
    }

    const tabsBar = (
        <ProjectTabs
            tabs={tabs}
            activeId={activeTabId}
            busy={tabBusy}
            onSelect={switchTab}
            onAdd={addTab}
            onRename={renameTab}
            onClose={closeTab}
        />
    );

    // key = tab aktif: pindah tab memuat ulang halaman dan mengosongkan riwayat project sebelumnya.
    return <TerminalWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

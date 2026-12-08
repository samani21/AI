'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import {
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Copy,
    GitCommit,
    Hammer,
    Loader2,
    Play,
    Plus,
    RotateCw,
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
    BUILD_COMMAND,
    BUILD_CONFIRM_REASON,
    COMMIT_MESSAGE_MAX,
    PM2_DEFAULT_PROCESS,
    PM2_NAME_MAX,
    PM2_RESTART_CONFIRM_REASON,
    PUSH_COMMAND,
    PUSH_CONFIRM_REASON,
    pm2RestartCommand,
    validateCommitMessage,
    validatePm2Name,
    type TerminalJob,
} from '@/lib/terminalActions';
import { classifyCommand, normalizeCommand } from '@/lib/terminalCommand';
import type { TerminalEntry } from '@/lib/terminalTypes';
import type { BotConfig, RepoConfig, RepoStack } from '@/lib/types';

const BASE_PRESETS: Record<RepoStack, string[]> = {
    node: ['npm run typecheck', 'npm run lint', 'git status'],
    laravel: ['composer validate', 'php artisan route:list', 'git status'],
    php: ['composer validate', 'git status'],
    other: ['git status'],
};

const STATUS_LABEL: Record<TerminalEntry['status'], string> = {
    berjalan: 'Berjalan',
    selesai: 'Selesai',
    gagal: 'Gagal',
    ditolak: 'Ditolak',
};

/** Kunci localStorage untuk nama proses PM2 terakhir (satu nilai untuk browser ini). */
const PM2_NAME_KEY = 'bot-terminal-pm2-name';

function readPm2Name(): string {
    if (typeof window === 'undefined') return PM2_DEFAULT_PROCESS;
    try {
        return window.localStorage.getItem(PM2_NAME_KEY) ?? PM2_DEFAULT_PROCESS;
    } catch {
        return PM2_DEFAULT_PROCESS;
    }
}

function savePm2Name(name: string): void {
    try {
        window.localStorage.setItem(PM2_NAME_KEY, name);
    } catch {
        /* penyimpanan ditolak browser: nama tetap dipakai di halaman ini */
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
    const [pm2Name, setPm2Name] = useState(readPm2Name);
    const [pending, setPending] = useState<PendingRun | null>(null);
    const [openMap, setOpenMap] = useState<Record<number, boolean>>({});

    const repo = config.repos.find((r) => r.id === repoId) ?? config.repos[0];
    const verdict = command.trim() ? classifyCommand(command) : null;
    const canRun = repo !== undefined && verdict !== null && verdict.kind !== 'reject' && !t.busy;
    const commitCheck = validateCommitMessage(commitMessage);
    const pm2Check = validatePm2Name(pm2Name);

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
        savePm2Name(value);
    };

    const restartPm2 = () => {
        if (!pm2Check.ok) return;
        launch(
            { action: 'pm2-restart', command: pm2RestartCommand(pm2Check.name), processName: pm2Check.name },
            PM2_RESTART_CONFIRM_REASON,
        );
    };

    const confirmRun = async () => {
        if (!pending) return;
        const p = pending;
        setPending(null);
        const passed = await t.run(p.repoId, p.job, true);
        if (passed && p.job.action === 'pm2-restart') show('PM2 restart selesai.');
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
                                hint="Hanya npm, npx, node, composer, php artisan, dan git. Tanpa &&, ;, |, atau >."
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
                        </form>
                    )}
                </Card>

                {repo && (
                    <Card title="Git dan build">
                        <div className="space-y-5">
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

                            <div className="min-w-0 border-t border-line pt-4">
                                <p className="mb-2 text-xs text-muted">
                                    Push mengirim commit ke origin cabang main. Build menjalankan npm run build.
                                    Keduanya meminta konfirmasi dulu.
                                </p>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <Button
                                        size="md"
                                        disabled={t.busy}
                                        icon={<Upload className="size-4" aria-hidden />}
                                        onClick={() =>
                                            launch({ action: 'push', command: PUSH_COMMAND }, PUSH_CONFIRM_REASON)
                                        }
                                    >
                                        Push ke origin main
                                    </Button>
                                    <Button
                                        size="md"
                                        disabled={t.busy}
                                        icon={<Hammer className="size-4" aria-hidden />}
                                        onClick={() =>
                                            launch({ action: 'build', command: BUILD_COMMAND }, BUILD_CONFIRM_REASON)
                                        }
                                    >
                                        Build proyek
                                    </Button>
                                </div>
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
                        </div>
                    </Card>
                )}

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

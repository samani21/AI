import { useState } from 'react';
import { Check, ClipboardCopy, ExternalLink, FileCheck2, ListChecks, Play, Trash2, X } from 'lucide-react';
import { parseBrowserPlan } from '@/lib/browserSteps';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import { ROLE_BADGE } from '@/lib/repoDefaults';
import { planStepCommands } from '@/lib/testCommand';
import { parseUjiRef } from '@/lib/ujiBot';
import type { RepoConfig, TestSide } from '@/lib/types';
import type { ToastVariant } from './Toast';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextInput } from './ui/Field';

type StatusMap = Record<string, boolean>;
type StripState = 'pass' | 'fail' | 'pending';

const STRIP_TONE: Record<StripState, string> = { pass: 'bg-pass', fail: 'bg-fail', pending: 'bg-line' };

function ProgressStrip({ states, label }: { states: StripState[]; label: string }) {
    return (
        <div role="img" aria-label={label} className="flex flex-wrap gap-0.5">
            {states.slice(0, 24).map((s, i) => (
                <span key={i} className={`h-1.5 w-3 rounded-full ${STRIP_TONE[s]}`} />
            ))}
        </div>
    );
}

function parseDetails(raw: string): { label: string; value: string }[] {
    return raw
        .split(/\r?\n/)
        .slice(1)
        .map((line) => line.trim().replace(/^-\s*/, ''))
        .map((line) => {
            const m = line.match(/^(Langkah|Hasil benar|Lulus):\s*(.*)$/i);
            return m ? { label: m[1], value: m[2] } : { label: '', value: line };
        })
        .filter((d) => d.label.toLowerCase() !== 'lulus' && d.value);
}

interface ItemProps {
    item: ParsedTestItem;
    canChrome: boolean;
    status: boolean | undefined;
    running: boolean;
    runningTest: boolean;
    runningUji: boolean;
    busy: boolean;
    onRunBrowser: (item: ParsedTestItem) => void;
    onRunTest: (item: ParsedTestItem) => void;
    onRunUji: (item: ParsedTestItem) => void;
    onSetStatus: (number: string, value: boolean) => void;
}

function TestItemCard({
    item,
    canChrome,
    status,
    running,
    runningTest,
    runningUji,
    busy,
    onRunBrowser,
    onRunTest,
    onRunUji,
    onSetStatus,
}: ItemProps) {
    const details = parseDetails(item.raw);
    const plan = planStepCommands(item.raw);
    const browser = parseBrowserPlan(item.raw);
    const uji = parseUjiRef(item.raw);
    const browserErrors = browser?.errors ?? [];
    const showPlay = !uji && (plan.commands.length > 0 || plan.blocked !== null);
    const segment = (active: boolean, tone: string) =>
        `flex h-10 flex-1 items-center justify-center gap-1 px-3 text-xs font-medium transition-colors sm:h-8 sm:flex-none ${active ? tone : 'text-muted hover:text-fg'}`;

    return (
        <li className="rounded-xl border border-line bg-raised/40 p-3.5 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">
                        <span className="mr-2 font-mono text-muted">{item.number}</span>
                        {item.title}
                    </p>
                    {details.length > 0 && (
                        <dl className="mt-2 grid grid-cols-1 gap-y-0.5 text-xs leading-relaxed sm:grid-cols-[6.5rem_1fr] sm:gap-x-3 sm:gap-y-1">
                            {details.map((d, idx) => (
                                <div key={idx} className="contents">
                                    <dt className="text-muted">{d.label}</dt>
                                    <dd className="mb-1.5 text-fg/85 sm:mb-0">{d.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {uji && (
                        <p className="mt-2 text-xs text-muted">
                            Berkas bot{' '}
                            <span className="font-mono break-all text-fg">
                                uji-bot/{uji.paket}-{uji.nomor}.json
                            </span>
                            , dijalankan di tab browser baru dan hasilnya ditandai otomatis.
                        </p>
                    )}
                    {plan.blocked && <p className="mt-2 text-xs text-fail">{plan.blocked}</p>}
                    {browserErrors.length > 0 && (
                        <ul className="mt-2 space-y-0.5 text-xs text-fail">
                            {browserErrors.map((e, idx) => (
                                <li key={idx}>{e}</li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                    {showPlay && (
                        <Button
                            loading={runningTest}
                            disabled={busy || plan.commands.length === 0}
                            icon={<Play className="size-3.5" aria-hidden />}
                            onClick={() => onRunTest(item)}
                        >
                            Play
                        </Button>
                    )}
                    {uji && (
                        <Button
                            loading={runningUji}
                            disabled={busy}
                            icon={<ExternalLink className="size-3.5" aria-hidden />}
                            onClick={() => onRunUji(item)}
                        >
                            Buka di browser
                        </Button>
                    )}
                    {canChrome && !uji && (
                        <Button loading={running} disabled={busy || browserErrors.length > 0} onClick={() => onRunBrowser(item)}>
                            {browser ? 'Jalankan di Chrome' : 'Tes di Chrome'}
                        </Button>
                    )}
                    <div
                        role="group"
                        aria-label={`Hasil uji ${item.number}`}
                        className="flex w-full overflow-hidden rounded-xl border border-line sm:w-auto"
                    >
                        <button
                            type="button"
                            aria-pressed={status === true}
                            onClick={() => onSetStatus(item.number, true)}
                            className={segment(status === true, 'bg-pass/15 text-pass')}
                        >
                            <Check className="size-3.5" aria-hidden /> Lulus
                        </button>
                        <button
                            type="button"
                            aria-pressed={status === false}
                            onClick={() => onSetStatus(item.number, false)}
                            className={`border-l border-line ${segment(status === false, 'bg-fail/15 text-fail')}`}
                        >
                            <X className="size-3.5" aria-hidden /> Gagal
                        </button>
                    </div>
                </div>
            </div>
        </li>
    );
}

interface Props {
    parsed: ParsedClaudeResponse;
    repos: RepoConfig[];
    chromeEnabled: boolean;
    activeTab: TestSide;
    statuses: Record<TestSide, StatusMap>;
    busyAction: string | null;
    report: string;
    /** Alamat dasar uji yang diketik untuk repo aktif ('' = pakai URL dev di Pengaturan). */
    baseUrl: string;
    onBaseUrlChange: (repoId: string, value: string) => void;
    onTabChange: (tab: TestSide) => void;
    onRunBrowser: (repoId: string, item: ParsedTestItem) => void;
    onRunTest: (repoId: string, item: ParsedTestItem) => void;
    onRunUji: (repoId: string, item: ParsedTestItem) => void;
    onSetStatus: (side: TestSide, number: string, value: boolean) => void;
    onMarkAll: (side: TestSide, value: boolean) => void;
    onSaveDocs: () => void;
    /** Menghapus catatan uji tersimpan beserta statusnya. */
    onClearNotes: () => void;
    /** Menampilkan toast (dipakai saat Salin hasil uji). */
    onNotify: (message: string, variant: ToastVariant) => void;
}

export function TestListCard({
    parsed,
    repos,
    chromeEnabled,
    activeTab,
    statuses,
    busyAction,
    report,
    baseUrl,
    onBaseUrlChange,
    onTabChange,
    onRunBrowser,
    onRunTest,
    onRunUji,
    onSetStatus,
    onMarkAll,
    onSaveDocs,
    onClearNotes,
    onNotify,
}: Props) {
    const [copyState, setCopyState] = useState<'idle' | 'ok' | 'error'>('idle');
    const activeRepo = repos.find((r) => r.id === activeTab);
    const tests = parsed.tests[activeTab] ?? [];
    const sideStatuses = statuses[activeTab] ?? {};
    const hasAnyTest = Object.values(parsed.tests).some((list) => list.length > 0);
    const hasAnyStatus = Object.values(statuses).some((side) => Object.keys(side ?? {}).length > 0);
    const busy = busyAction !== null;
    const canChrome = chromeEnabled && activeRepo?.role === 'frontend';
    const logFiles = repos.map((r) => r.testLogFile).filter(Boolean);
    // Isian alamat dasar hanya perlu bila ada uji yang membuka halaman (Chrome atau tab browser).
    const needsBase = tests.length > 0 && (canChrome || tests.some((t) => parseUjiRef(t.raw) !== null));
    const settingsUrl = activeRepo?.devUrl.trim() ?? '';

    const states: StripState[] = tests.map((t) => {
        const s = sideStatuses[t.number];
        return s === true ? 'pass' : s === false ? 'fail' : 'pending';
    });
    const pass = states.filter((s) => s === 'pass').length;
    const fail = states.filter((s) => s === 'fail').length;
    const pending = states.length - pass - fail;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(report);
            setCopyState('ok');
            onNotify('Hasil uji tersalin ke clipboard.', 'success');
        } catch {
            setCopyState('error');
            onNotify('Gagal menyalin hasil uji. Izin clipboard ditolak.', 'error');
        }
        setTimeout(() => setCopyState('idle'), 2000);
    };

    const copyLabel = copyState === 'ok' ? 'Tersalin' : copyState === 'error' ? 'Gagal menyalin' : 'Salin hasil uji';

    return (
        <Card
            step={3}
            title="Catat hasil uji"
            actions={
                hasAnyTest && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        {tests.length > 0 && (
                            <Button variant="ghost" icon={<ListChecks className="size-3.5" aria-hidden />} onClick={() => onMarkAll(activeTab, true)}>
                                Tandai semua lulus
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            disabled={busy}
                            icon={<Trash2 className="size-3.5" aria-hidden />}
                            onClick={onClearNotes}
                            title="Hapus catatan uji tersimpan beserta status Lulus dan Gagal"
                        >
                            Bersihkan catatan
                        </Button>
                    </div>
                )
            }
        >
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                    role="tablist"
                    aria-label="Repo yang diuji"
                    className="no-scrollbar flex max-w-full overflow-x-auto rounded-xl border border-line bg-raised/40 p-1 text-xs"
                >
                    {repos.map((repo) => (
                        <button
                            key={repo.id}
                            role="tab"
                            aria-selected={activeTab === repo.id}
                            onClick={() => onTabChange(repo.id)}
                            className={`shrink-0 rounded-lg px-3.5 py-2 font-medium whitespace-nowrap transition-colors ${
                                activeTab === repo.id ? ROLE_BADGE[repo.role] : 'text-muted hover:text-fg'
                            }`}
                        >
                            Uji {repo.name} ({parsed.tests[repo.id]?.length ?? 0})
                        </button>
                    ))}
                </div>

                {tests.length > 0 && (
                    <div className="flex flex-col gap-1.5 sm:items-end">
                        <ProgressStrip states={states} label={`${pass} lulus, ${fail} gagal, ${pending} belum dicek`} />
                        <span className="text-xs text-muted">
                            <span className="text-pass">{pass} lulus</span>, <span className="text-fail">{fail} gagal</span>, {pending} belum
                        </span>
                    </div>
                )}
            </div>

            {needsBase && activeRepo && (
                <div className="mb-4">
                    <Field
                        label="Alamat dasar uji"
                        htmlFor="uji-base-url"
                        hint={
                            settingsUrl
                                ? 'Kosong = pakai URL dev repo di Pengaturan. Halaman yang dibuka mengikuti langkah buka /path di uji. Hanya localhost atau 127.0.0.1.'
                                : 'URL dev repo di Pengaturan masih kosong. Isi di sini supaya Chrome tahu ke mana; bila kosong, tab Buka di browser memakai alamat bot ini. Hanya localhost atau 127.0.0.1.'
                        }
                    >
                        <TextInput
                            id="uji-base-url"
                            value={baseUrl}
                            placeholder={settingsUrl || 'http://localhost:3000'}
                            className="font-mono text-xs"
                            onChange={(e) => onBaseUrlChange(activeRepo.id, e.target.value)}
                        />
                    </Field>
                </div>
            )}

            {tests.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line py-8 text-center">
                    <ListChecks className="size-6 text-muted" aria-hidden />
                    <p className="text-sm text-fg">Belum ada uji {activeRepo?.name ?? ''}</p>
                    <p className="max-w-xs px-4 text-xs text-muted">
                        Uji dikenali dari baris Langkah, Hasil benar, dan Lulus di jawaban Claude.
                    </p>
                </div>
            ) : (
                <ul className="space-y-2.5 sm:max-h-[32rem] sm:overflow-y-auto sm:pr-1">
                    {tests.map((item) => (
                        <TestItemCard
                            key={item.number}
                            item={item}
                            canChrome={canChrome}
                            status={sideStatuses[item.number]}
                            running={busyAction === `CHROME:${activeTab}:${item.number}`}
                            runningTest={busyAction === `TEST:${activeTab}:${item.number}`}
                            runningUji={busyAction === `UJI:${activeTab}:${item.number}`}
                            busy={busy}
                            onRunBrowser={(it) => onRunBrowser(activeTab, it)}
                            onRunTest={(it) => onRunTest(activeTab, it)}
                            onRunUji={(it) => onRunUji(activeTab, it)}
                            onSetStatus={(n, v) => onSetStatus(activeTab, n, v)}
                        />
                    ))}
                </ul>
            )}

            <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-sm text-xs text-muted">
                    {logFiles.length > 0 ? (
                        <>
                            Hasil dicatat ke{' '}
                            {logFiles.map((f, i) => (
                                <span key={`${f}-${i}`}>
                                    {i > 0 && ' dan '}
                                    <span className="font-mono break-all text-fg">{f}</span>
                                </span>
                            ))}
                            . Uji yang belum ditandai dicatat sebagai lulus.
                        </>
                    ) : (
                        'Belum ada file catatan uji. Atur di Pengaturan pada tiap repo.'
                    )}
                    {hasAnyTest && ' Daftar uji dan statusnya tersimpan di browser ini per project, sampai ada jawaban baru atau dibersihkan.'}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Button
                        className="w-full sm:w-auto"
                        icon={
                            copyState === 'ok' ? (
                                <Check className="size-3.5 text-pass" aria-hidden />
                            ) : copyState === 'error' ? (
                                <X className="size-3.5 text-fail" aria-hidden />
                            ) : (
                                <ClipboardCopy className="size-3.5" aria-hidden />
                            )
                        }
                        disabled={!hasAnyTest || !hasAnyStatus}
                        onClick={handleCopy}
                        title="Salin ringkasan hasil uji untuk ditempel ke chat AI"
                    >
                        {copyLabel}
                    </Button>
                    <Button
                        className="w-full sm:w-auto"
                        variant="primary"
                        loading={busyAction === 'WRITE_DOCS'}
                        disabled={busy || !hasAnyTest || logFiles.length === 0}
                        icon={<FileCheck2 className="size-3.5" aria-hidden />}
                        onClick={() => onSaveDocs()}
                    >
                        Catat hasil
                    </Button>
                </div>
            </div>
        </Card>
    );
}

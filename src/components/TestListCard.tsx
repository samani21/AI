import { useState } from 'react';
import { Check, ClipboardCopy, FileCheck2, ListChecks, Play, X } from 'lucide-react';
import { parseBrowserPlan } from '@/lib/browserSteps';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import { ROLE_BADGE } from '@/lib/repoDefaults';
import { planStepCommands } from '@/lib/testCommand';
import type { RepoConfig, TestSide } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

type StatusMap = Record<string, boolean>;
type StripState = 'pass' | 'fail' | 'pending';

const STRIP_TONE: Record<StripState, string> = { pass: 'bg-pass', fail: 'bg-fail', pending: 'bg-line' };

function ProgressStrip({ states, label }: { states: StripState[]; label: string }) {
    return (
        <div role="img" aria-label={label} className="flex gap-0.5">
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
    busy: boolean;
    onRunBrowser: (item: ParsedTestItem) => void;
    onRunTest: (item: ParsedTestItem) => void;
    onSetStatus: (number: string, value: boolean) => void;
}

function TestItemCard({ item, canChrome, status, running, runningTest, busy, onRunBrowser, onRunTest, onSetStatus }: ItemProps) {
    const details = parseDetails(item.raw);
    const plan = planStepCommands(item.raw);
    const browser = parseBrowserPlan(item.raw);
    const browserErrors = browser?.errors ?? [];
    const showPlay = plan.commands.length > 0 || plan.blocked !== null;
    const segment = (active: boolean, tone: string) =>
        `flex h-7 items-center gap-1 px-2.5 text-xs font-medium transition-colors ${active ? tone : 'text-muted hover:text-fg'}`;

    return (
        <li className="rounded-lg border border-line bg-ink p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">
                        <span className="mr-2 font-mono text-muted">{item.number}</span>
                        {item.title}
                    </p>
                    {details.length > 0 && (
                        <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1 text-xs leading-relaxed">
                            {details.map((d, idx) => (
                                <div key={idx} className="contents">
                                    <dt className="text-muted">{d.label}</dt>
                                    <dd className="text-fg/85">{d.value}</dd>
                                </div>
                            ))}
                        </dl>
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

                <div className="flex shrink-0 items-center gap-2">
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
                    {canChrome && (
                        <Button loading={running} disabled={busy || browserErrors.length > 0} onClick={() => onRunBrowser(item)}>
                            {browser ? 'Jalankan di Chrome' : 'Tes di Chrome'}
                        </Button>
                    )}
                    <div role="group" aria-label={`Hasil uji ${item.number}`} className="flex overflow-hidden rounded-lg border border-line">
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
    onTabChange: (tab: TestSide) => void;
    onRunBrowser: (repoId: string, item: ParsedTestItem) => void;
    onRunTest: (repoId: string, item: ParsedTestItem) => void;
    onSetStatus: (side: TestSide, number: string, value: boolean) => void;
    onMarkAll: (side: TestSide, value: boolean) => void;
    onSaveDocs: () => void;
}

export function TestListCard({
    parsed,
    repos,
    chromeEnabled,
    activeTab,
    statuses,
    busyAction,
    report,
    onTabChange,
    onRunBrowser,
    onRunTest,
    onSetStatus,
    onMarkAll,
    onSaveDocs,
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
        } catch {
            setCopyState('error');
        }
        setTimeout(() => setCopyState('idle'), 2000);
    };

    const copyLabel = copyState === 'ok' ? 'Tersalin' : copyState === 'error' ? 'Gagal menyalin' : 'Salin hasil uji';

    return (
        <Card
            step={4}
            title="Catat hasil uji"
            actions={
                tests.length > 0 && (
                    <Button variant="ghost" icon={<ListChecks className="size-3.5" aria-hidden />} onClick={() => onMarkAll(activeTab, true)}>
                        Tandai semua lulus
                    </Button>
                )
            }
        >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div role="tablist" aria-label="Repo yang diuji" className="inline-flex flex-wrap rounded-lg border border-line bg-ink p-0.5 text-xs">
                    {repos.map((repo) => (
                        <button
                            key={repo.id}
                            role="tab"
                            aria-selected={activeTab === repo.id}
                            onClick={() => onTabChange(repo.id)}
                            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${activeTab === repo.id ? ROLE_BADGE[repo.role] : 'text-muted hover:text-fg'
                                }`}
                        >
                            Uji {repo.name} ({parsed.tests[repo.id]?.length ?? 0})
                        </button>
                    ))}
                </div>

                {tests.length > 0 && (
                    <div className="flex items-center gap-3">
                        <ProgressStrip states={states} label={`${pass} lulus, ${fail} gagal, ${pending} belum dicek`} />
                        <span className="text-xs text-muted">
                            <span className="text-pass">{pass} lulus</span>, <span className="text-fail">{fail} gagal</span>, {pending} belum
                        </span>
                    </div>
                )}
            </div>

            {tests.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line py-8 text-center">
                    <ListChecks className="size-6 text-muted" aria-hidden />
                    <p className="text-sm text-fg">Belum ada uji {activeRepo?.name ?? ''}</p>
                    <p className="max-w-xs text-xs text-muted">
                        Uji dikenali dari baris Langkah, Hasil benar, dan Lulus di jawaban Claude.
                    </p>
                </div>
            ) : (
                <ul className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                    {tests.map((item) => (
                        <TestItemCard
                            key={item.number}
                            item={item}
                            canChrome={canChrome}
                            status={sideStatuses[item.number]}
                            running={busyAction === `CHROME:${activeTab}:${item.number}`}
                            runningTest={busyAction === `TEST:${activeTab}:${item.number}`}
                            busy={busy}
                            onRunBrowser={(it) => onRunBrowser(activeTab, it)}
                            onRunTest={(it) => onRunTest(activeTab, it)}
                            onSetStatus={(n, v) => onSetStatus(activeTab, n, v)}
                        />
                    ))}
                </ul>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="max-w-sm text-xs text-muted">
                    {logFiles.length > 0 ? (
                        <>
                            Hasil dicatat ke{' '}
                            {logFiles.map((f, i) => (
                                <span key={`${f}-${i}`}>
                                    {i > 0 && ' dan '}
                                    <span className="font-mono text-fg">{f}</span>
                                </span>
                            ))}
                            . Uji yang belum ditandai dicatat sebagai lulus.
                        </>
                    ) : (
                        'Belum ada file catatan uji. Atur di Pengaturan pada tiap repo.'
                    )}
                </p>
                <div className="flex items-center gap-2">
                    <Button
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
                        variant="primary"
                        loading={busyAction === 'WRITE_DOCS'}
                        disabled={busy || !hasAnyTest || logFiles.length === 0}
                        icon={<FileCheck2 className="size-3.5" aria-hidden />}
                        onClick={onSaveDocs}
                    >
                        Catat hasil
                    </Button>
                </div>
            </div>
        </Card>
    );
}

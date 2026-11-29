import type { ReactNode } from 'react';
import { CheckCircle2, ChevronRight, Globe, Loader2, Server, ShieldCheck, Terminal, Trash2, XCircle } from 'lucide-react';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import type { AuditRuleResult, PostmanSummary, TestMode } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

const CONTRACT_ITEM: ParsedTestItem = {
    number: '0',
    title: 'Kontrak awal (D6) & Halaman Utama',
    raw: 'Buka halaman FE dan cek kontrak awal D6',
    passed: null,
};

const ACTION_LABEL: Record<string, string> = {
    BE_TYPECHECK: 'Typecheck backend',
    BE_SEED: 'Perintah seed',
    BE_POSTMAN: 'Uji Postman (Newman)',
    FE_CHECK: 'Typecheck dan lint frontend',
    FE_AUDIT: 'Audit gaya D2',
    FE_BROWSER_0: 'Uji FE di Chrome',
};

function Group({ title, side, icon, children }: { title: string; side: 'be' | 'fe'; icon: ReactNode; children: ReactNode }) {
    return (
        <div className="rounded-md border border-line bg-ink p-3">
            <div className={`mb-2.5 flex items-center gap-2 text-xs font-semibold ${side === 'be' ? 'text-be' : 'text-fe'}`}>
                {icon}
                {title}
            </div>
            <div className="flex flex-wrap gap-2">{children}</div>
        </div>
    );
}

function AuditPanel({ results }: { results: AuditRuleResult[] }) {
    const clean = results.filter((r) => r.passed).length;
    return (
        <div className="mt-4 overflow-hidden rounded-md border border-line bg-ink">
            <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-xs font-semibold">
                <ShieldCheck className={`size-4 ${clean === results.length ? 'text-pass' : 'text-fail'}`} aria-hidden />
                Audit gaya D2: {clean} dari {results.length} aturan bersih
            </div>
            <ul>
                {results.map((rule) => (
                    <li key={rule.id} className="border-b border-line last:border-b-0">
                        <details className="group">
                            <summary
                                className={`flex items-start gap-2 px-3 py-2 text-xs ${rule.hits.length > 0 ? 'cursor-pointer hover:bg-raised/50' : 'cursor-default'} list-none`}
                            >
                                {rule.passed ? (
                                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-pass" aria-label="Bersih" />
                                ) : (
                                    <XCircle className="mt-0.5 size-3.5 shrink-0 text-fail" aria-label="Ada temuan" />
                                )}
                                <span className="flex-1 text-muted">{rule.label}</span>
                                {!rule.passed && (
                                    <span className="flex shrink-0 items-center gap-1 text-fail">
                                        {rule.hits.length} temuan
                                        <ChevronRight className="size-3 transition-transform group-open:rotate-90" aria-hidden />
                                    </span>
                                )}
                            </summary>
                            {rule.hits.length > 0 && (
                                <ul className="space-y-1 border-t border-line bg-panel px-3 py-2 font-mono text-[11px] leading-relaxed text-fail/90">
                                    {rule.hits.slice(0, 5).map((h, i) => (
                                        <li key={i} className="break-all">
                                            <span className="text-muted">
                                                {h.file}:{h.line}
                                            </span>{' '}
                                            {h.text}
                                        </li>
                                    ))}
                                    {rule.hits.length > 5 && <li className="text-muted">dan {rule.hits.length - 5} temuan lain</li>}
                                </ul>
                            )}
                        </details>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function PostmanPanel({ summary }: { summary: PostmanSummary }) {
    const passed = summary.totalAssertions - summary.failedAssertions;
    const pct = summary.totalAssertions === 0 ? 0 : Math.round((passed / summary.totalAssertions) * 100);
    return (
        <div className="mt-4 overflow-hidden rounded-md border border-line bg-ink">
            <div className="space-y-2 border-b border-line px-3 py-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Newman: {passed} dari {summary.totalAssertions} assertion lulus</span>
                    <span className={summary.failedAssertions === 0 ? 'text-pass' : 'text-fail'}>{pct}%</span>
                </div>
                <div className="h-1.5 bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`h-full ${summary.failedAssertions === 0 ? 'bg-pass' : 'bg-fail'}`} style={{ width: `${pct}%` }} />
                </div>
            </div>
            <ul className="max-h-44 divide-y divide-line overflow-y-auto">
                {summary.details.map((item, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-3 px-3 py-1.5 text-xs">
                        <span className="text-muted">
                            <span className="text-fg">{item.itemName}</span> {item.assertion}
                            {!item.passed && item.error && <span className="mt-0.5 block text-fail">{item.error}</span>}
                        </span>
                        {item.passed ? (
                            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-pass" aria-label="Lulus" />
                        ) : (
                            <XCircle className="mt-0.5 size-3.5 shrink-0 text-fail" aria-label="Gagal" />
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}

interface Props {
    parsed: ParsedClaudeResponse;
    hasPostmanFile: boolean;
    busyAction: string | null;
    auditResults: AuditRuleResult[] | null;
    postmanResults: PostmanSummary | null;
    terminalLogs: string;
    onRunStep: (mode: TestMode, seedCommand?: string) => void;
    onRunAudit: () => void;
    onRunBrowser: (item: ParsedTestItem) => void;
}

export function RunnerCard({
    parsed,
    hasPostmanFile,
    busyAction,
    auditResults,
    postmanResults,
    terminalLogs,
    onRunStep,
    onRunAudit,
    onRunBrowser,
}: Props) {
    const busy = busyAction !== null;
    const is = (key: string) => busyAction === key;

    return (
        <Card step={3} title="Jalankan pengujian">
            <div className="grid gap-3 sm:grid-cols-2">
                <Group title="Backend" side="be" icon={<Server className="size-3.5" aria-hidden />}>
                    <Button disabled={busy} loading={is('BE_TYPECHECK')} onClick={() => onRunStep('BE_TYPECHECK')}>
                        Typecheck
                    </Button>
                    {parsed.seedCommand && (
                        <Button disabled={busy} loading={is('BE_SEED')} onClick={() => onRunStep('BE_SEED', parsed.seedCommand!)}>
                            Seed uji
                        </Button>
                    )}
                    <Button
                        disabled={busy || !hasPostmanFile}
                        loading={is('BE_POSTMAN')}
                        title={hasPostmanFile ? undefined : 'Belum ada koleksi Postman di jawaban Claude'}
                        onClick={() => onRunStep('BE_POSTMAN')}
                    >
                        Postman (Newman)
                    </Button>
                    {parsed.cleanSeedCommand && (
                        <Button
                            variant="danger"
                            disabled={busy}
                            icon={<Trash2 className="size-3.5" aria-hidden />}
                            onClick={() => onRunStep('BE_SEED', parsed.cleanSeedCommand!)}
                        >
                            Bersihkan seed
                        </Button>
                    )}
                </Group>

                <Group title="Frontend" side="fe" icon={<Globe className="size-3.5" aria-hidden />}>
                    <Button disabled={busy} loading={is('FE_CHECK')} onClick={() => onRunStep('FE_CHECK')}>
                        Typecheck dan lint
                    </Button>
                    <Button disabled={busy} loading={is('FE_AUDIT')} onClick={onRunAudit}>
                        Audit gaya D2
                    </Button>
                    <Button disabled={busy} loading={is('FE_BROWSER_0')} onClick={() => onRunBrowser(CONTRACT_ITEM)}>
                        Uji di Chrome
                    </Button>
                </Group>
            </div>

            {auditResults && <AuditPanel results={auditResults} />}
            {postmanResults && <PostmanPanel summary={postmanResults} />}

            {(terminalLogs || busy) && (
                <div className="mt-4 overflow-hidden rounded-md border border-line bg-black/40">
                    <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-xs text-muted">
                        {busy ? <Loader2 className="size-3.5 animate-spin text-sun" aria-hidden /> : <Terminal className="size-3.5" aria-hidden />}
                        {busy ? `Berjalan: ${ACTION_LABEL[busyAction!] ?? busyAction}` : 'Keluaran terakhir'}
                    </div>
                    <pre aria-live="polite" className="max-h-44 overflow-auto p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-pass">
                        {terminalLogs}
                    </pre>
                </div>
            )}
        </Card>
    );
}

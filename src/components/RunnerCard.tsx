import type { ReactNode } from 'react';
import {
    Boxes,
    CheckCircle2,
    ChevronRight,
    Globe,
    Loader2,
    Server,
    ShieldCheck,
    Terminal,
    Trash2,
    XCircle,
} from 'lucide-react';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import { ROLE_TEXT } from '@/lib/repoDefaults';
import type { AuditRuleResult, BotConfig, PostmanSummary, RepoConfig, RepoRole } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

const CONTRACT_ITEM: ParsedTestItem = {
    number: '0',
    title: 'Kontrak awal & halaman utama',
    raw: 'Buka halaman dan cek kontrak awal',
    passed: null,
};

const ROLE_ICON: Record<RepoRole, ReactNode> = {
    backend: <Server className="size-3.5" aria-hidden />,
    frontend: <Globe className="size-3.5" aria-hidden />,
    other: <Boxes className="size-3.5" aria-hidden />,
};

function actionLabel(key: string, repos: RepoConfig[]): string {
    const [kind, id] = key.split(':');
    const name = repos.find((r) => r.id === id)?.name ?? id;
    switch (kind) {
        case 'CHECK':
            return `Cek kode ${name}`;
        case 'AUDIT':
            return `Audit kode ${name}`;
        case 'CHROME':
            return `Uji Chrome ${name}`;
        case 'SEED':
            return 'Perintah seed';
        case 'SEED_CLEAN':
            return 'Bersihkan seed';
        case 'POSTMAN':
            return 'Uji Postman (Newman)';
        default:
            return key;
    }
}

function Group({ title, role, children }: { title: string; role: RepoRole; children: ReactNode }) {
    return (
        <div className="rounded-xl border border-line bg-raised/40 p-3.5">
            <div className={`mb-2.5 flex items-center gap-2 text-xs font-semibold ${ROLE_TEXT[role]}`}>
                {ROLE_ICON[role]}
                {title}
            </div>
            <div className="flex flex-wrap gap-2 *:flex-1 sm:*:flex-none">{children}</div>
        </div>
    );
}

function AuditPanel({ title, results }: { title: string; results: AuditRuleResult[] }) {
    const clean = results.filter((r) => r.passed).length;
    return (
        <div className="mt-4 overflow-hidden rounded-xl border border-line bg-raised/40">
            <div className="flex items-center gap-2 border-b border-line px-3 py-2.5 text-xs font-semibold">
                <ShieldCheck className={`size-4 ${clean === results.length ? 'text-pass' : 'text-fail'}`} aria-hidden />
                Audit {title}: {clean} dari {results.length} aturan bersih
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
    const assertPassed = summary.totalAssertions - summary.failedAssertions;
    const totalRequests = summary.totalRequests ?? 0;
    const failedRequests = summary.failedRequests ?? 0;
    const requestPassed = totalRequests - failedRequests;
    const requests = summary.requests ?? [];

    // Collection tanpa pm.test: persentase dan warna mengikuti hasil request.
    const byRequest = summary.totalAssertions === 0 && totalRequests > 0;
    const total = byRequest ? totalRequests : summary.totalAssertions;
    const good = byRequest ? requestPassed : assertPassed;
    const pct = total === 0 ? 0 : Math.round((good / total) * 100);
    const allGood = summary.failedAssertions === 0 && failedRequests === 0;

    return (
        <div className="mt-4 overflow-hidden rounded-xl border border-line bg-raised/40">
            <div className="space-y-2 border-b border-line px-3 py-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                    <span>
                        Newman: {assertPassed} dari {summary.totalAssertions} assertion lulus
                    </span>
                    <span className={allGood ? 'text-pass' : 'text-fail'}>{pct}%</span>
                </div>
                {totalRequests > 0 && (
                    <div className="text-xs text-muted">
                        Request: {requestPassed} dari {totalRequests} berhasil
                        {byRequest && ' (collection belum punya pm.test, jadi yang dihitung hanya request terkirim tanpa error)'}
                    </div>
                )}
                <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`h-full ${allGood ? 'bg-pass' : 'bg-fail'}`} style={{ width: `${pct}%` }} />
                </div>
            </div>
            {requests.length > 0 && (
                <ul className="divide-y divide-line border-b border-line sm:max-h-44 sm:overflow-y-auto">
                    {requests.map((req, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-3 px-3 py-1.5 text-xs">
                            <span className="min-w-0 text-muted">
                                <span className="font-mono text-[11px]">{req.method}</span> <span className="text-fg">{req.name}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                                <span className="font-mono text-[11px] text-muted">{req.status ?? '-'}</span>
                                {req.passed ? (
                                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-pass" aria-label="Berhasil" />
                                ) : (
                                    <XCircle className="mt-0.5 size-3.5 shrink-0 text-fail" aria-label="Gagal" />
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            <ul className="divide-y divide-line sm:max-h-44 sm:overflow-y-auto">
                {summary.details.map((item, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-3 px-3 py-1.5 text-xs">
                        <span className="min-w-0 text-muted">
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
    config: BotConfig;
    parsed: ParsedClaudeResponse;
    hasPostmanFile: boolean;
    busyAction: string | null;
    auditResults: Record<string, AuditRuleResult[]>;
    postmanResults: PostmanSummary | null;
    terminalLogs: string;
    onRunCheck: (repoId: string) => void;
    onRunSeed: (command: string, key: 'SEED' | 'SEED_CLEAN') => void;
    onRunPostman: () => void;
    onRunAudit: (repoId: string) => void;
    onRunBrowser: (repoId: string, item: ParsedTestItem) => void;
}

export function RunnerCard({
    config,
    parsed,
    hasPostmanFile,
    busyAction,
    auditResults,
    postmanResults,
    terminalLogs,
    onRunCheck,
    onRunSeed,
    onRunPostman,
    onRunAudit,
    onRunBrowser,
}: Props) {
    const busy = busyAction !== null;
    const is = (key: string) => busyAction === key;
    const seedRepoId = (config.repos.find((r) => r.role === 'backend') ?? config.repos[0])?.id;

    return (
        <Card step={3} title="Jalankan pengujian">
            <div className="grid gap-3 sm:grid-cols-2">
                {config.repos.map((repo) => {
                    const hasCheck = repo.checkCommands.some((c) => c.trim());
                    const hasAudit = repo.auditRules.length > 0;
                    const isSeedRepo = repo.id === seedRepoId;
                    const showPostman = config.features.postman && isSeedRepo;
                    const showChrome = config.features.chrome && repo.role === 'frontend' && Boolean(repo.devUrl);
                    const showSeed = isSeedRepo && Boolean(parsed.seedCommand);
                    const showClean = isSeedRepo && Boolean(parsed.cleanSeedCommand);
                    const hasAny = hasCheck || hasAudit || showPostman || showChrome || showSeed || showClean;

                    return (
                        <Group key={repo.id} title={repo.name} role={repo.role}>
                            {hasCheck && (
                                <Button
                                    disabled={busy}
                                    loading={is(`CHECK:${repo.id}`)}
                                    title={repo.checkCommands.filter((c) => c.trim()).join(' → ')}
                                    onClick={() => onRunCheck(repo.id)}
                                >
                                    Cek kode
                                </Button>
                            )}
                            {showSeed && (
                                <Button disabled={busy} loading={is('SEED')} onClick={() => onRunSeed(parsed.seedCommand!, 'SEED')}>
                                    Seed uji
                                </Button>
                            )}
                            {showPostman && (
                                <Button
                                    disabled={busy || !hasPostmanFile}
                                    loading={is('POSTMAN')}
                                    title={hasPostmanFile ? undefined : 'Belum ada koleksi Postman di jawaban Claude'}
                                    onClick={onRunPostman}
                                >
                                    Postman (Newman)
                                </Button>
                            )}
                            {showClean && (
                                <Button
                                    variant="danger"
                                    disabled={busy}
                                    loading={is('SEED_CLEAN')}
                                    icon={<Trash2 className="size-3.5" aria-hidden />}
                                    onClick={() => onRunSeed(parsed.cleanSeedCommand!, 'SEED_CLEAN')}
                                >
                                    Bersihkan seed
                                </Button>
                            )}
                            {hasAudit && (
                                <Button disabled={busy} loading={is(`AUDIT:${repo.id}`)} onClick={() => onRunAudit(repo.id)}>
                                    Audit kode
                                </Button>
                            )}
                            {showChrome && (
                                <Button
                                    disabled={busy}
                                    loading={is(`CHROME:${repo.id}:0`)}
                                    onClick={() => onRunBrowser(repo.id, CONTRACT_ITEM)}
                                >
                                    Uji di Chrome
                                </Button>
                            )}
                            {!hasAny && <p className="text-xs text-muted">Belum ada aksi. Isi perintah cek di Pengaturan.</p>}
                        </Group>
                    );
                })}
                {config.repos.length === 0 && <p className="text-xs text-muted">Belum ada repo. Jalankan setup di Pengaturan.</p>}
            </div>

            {Object.entries(auditResults).map(([repoId, results]) => (
                <AuditPanel key={repoId} title={config.repos.find((r) => r.id === repoId)?.name ?? repoId} results={results} />
            ))}
            {postmanResults && <PostmanPanel summary={postmanResults} />}

            {(terminalLogs || busy) && (
                <div className="mt-4 overflow-hidden rounded-xl border border-line bg-black/40">
                    <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-xs text-muted">
                        {busy ? <Loader2 className="size-3.5 animate-spin text-sun" aria-hidden /> : <Terminal className="size-3.5" aria-hidden />}
                        {busy ? `Berjalan: ${actionLabel(busyAction!, config.repos)}` : 'Keluaran terakhir'}
                    </div>
                    <pre aria-live="polite" className="max-h-56 overflow-auto p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-pass">
                        {terminalLogs}
                    </pre>
                </div>
            )}
        </Card>
    );
}

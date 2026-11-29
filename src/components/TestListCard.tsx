import { useState } from 'react';
import { Check, ClipboardCopy, FileCheck2, ListChecks, X } from 'lucide-react';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import type { TestSide } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { PixelStrip, type PixelState } from './ui/PixelStrip';

type StatusMap = Record<string, boolean>;

const TAB_ACTIVE: Record<TestSide, string> = { FE: 'bg-fe/15 text-fe', BE: 'bg-be/15 text-be' };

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
    side: TestSide;
    status: boolean | undefined;
    running: boolean;
    busy: boolean;
    onRunBrowser: (item: ParsedTestItem) => void;
    onSetStatus: (number: string, value: boolean) => void;
}

function TestItemCard({ item, side, status, running, busy, onRunBrowser, onSetStatus }: ItemProps) {
    const details = parseDetails(item.raw);
    const segment = (active: boolean, tone: string) =>
        `flex h-7 items-center gap-1 px-2.5 text-xs font-medium transition-colors ${active ? tone : 'text-muted hover:text-fg'}`;

    return (
        <li className="rounded-md border border-line bg-ink p-3.5">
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
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    {side === 'FE' && (
                        <Button loading={running} disabled={busy} onClick={() => onRunBrowser(item)}>
                            Tes di Chrome
                        </Button>
                    )}
                    <div role="group" aria-label={`Hasil uji ${item.number}`} className="flex overflow-hidden rounded-md border border-line">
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
    activeTab: TestSide;
    statuses: Record<TestSide, StatusMap>;
    busyAction: string | null;
    report: string;
    onTabChange: (tab: TestSide) => void;
    onRunBrowser: (item: ParsedTestItem) => void;
    onSetStatus: (side: TestSide, number: string, value: boolean) => void;
    onMarkAll: (side: TestSide, value: boolean) => void;
    onSaveDocs: () => void;
}

export function TestListCard({
    parsed,
    activeTab,
    statuses,
    busyAction,
    report,
    onTabChange,
    onRunBrowser,
    onSetStatus,
    onMarkAll,
    onSaveDocs,
}: Props) {
    const [copied, setCopied] = useState(false);
    const tests = activeTab === 'BE' ? parsed.beTests : parsed.feTests;
    const hasAnyTest = parsed.beTests.length > 0 || parsed.feTests.length > 0;
    const busy = busyAction !== null;

    const states: PixelState[] = tests.map((t) => {
        const s = statuses[activeTab][t.number];
        return s === true ? 'pass' : s === false ? 'fail' : 'pending';
    });
    const pass = states.filter((s) => s === 'pass').length;
    const fail = states.filter((s) => s === 'fail').length;
    const pending = states.length - pass - fail;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(report);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* clipboard tidak tersedia */
        }
    };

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
                <div role="tablist" aria-label="Sisi pengujian" className="inline-flex rounded-md border border-line bg-ink p-0.5 text-xs">
                    {(['FE', 'BE'] as const).map((side) => (
                        <button
                            key={side}
                            role="tab"
                            aria-selected={activeTab === side}
                            onClick={() => onTabChange(side)}
                            className={`rounded-sm px-3 py-1.5 font-medium transition-colors ${activeTab === side ? TAB_ACTIVE[side] : 'text-muted hover:text-fg'
                                }`}
                        >
                            Uji {side} ({side === 'FE' ? parsed.feTests.length : parsed.beTests.length})
                        </button>
                    ))}
                </div>

                {tests.length > 0 && (
                    <div className="flex items-center gap-3">
                        <PixelStrip states={states} label={`${pass} lulus, ${fail} gagal, ${pending} belum dicek`} />
                        <span className="text-xs text-muted">
                            <span className="text-pass">{pass} lulus</span>, <span className="text-fail">{fail} gagal</span>, {pending} belum
                        </span>
                    </div>
                )}
            </div>

            {tests.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-line py-8 text-center">
                    <ListChecks className="size-6 text-muted" aria-hidden />
                    <p className="text-sm text-fg">Belum ada uji {activeTab}</p>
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
                            side={activeTab}
                            status={statuses[activeTab][item.number]}
                            running={busyAction === `FE_BROWSER_${item.number}`}
                            busy={busy}
                            onRunBrowser={onRunBrowser}
                            onSetStatus={(n, v) => onSetStatus(activeTab, n, v)}
                        />
                    ))}
                </ul>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="max-w-sm text-xs text-muted">
                    Hasil dicatat ke <span className="font-mono text-fg">PENGUJIANPANEL.md</span> dan{' '}
                    <span className="font-mono text-fg">PENGUJIAN.md</span>. Uji yang belum ditandai dicatat sebagai lulus.
                </p>
                <div className="flex items-center gap-2">
                    <Button
                        icon={copied ? <Check className="size-3.5 text-pass" /> : <ClipboardCopy className="size-3.5" />}
                        disabled={!hasAnyTest}
                        onClick={handleCopy}
                    >
                        {copied ? 'Tersalin' : 'Salin laporan'}
                    </Button>
                    <Button
                        variant="primary"
                        loading={busyAction === 'WRITE_DOCS'}
                        disabled={busy || !hasAnyTest}
                        icon={<FileCheck2 className="size-3.5" aria-hidden />}
                        onClick={onSaveDocs}
                    >
                        Catat ke PENGUJIAN
                    </Button>
                </div>
            </div>
        </Card>
    );
}

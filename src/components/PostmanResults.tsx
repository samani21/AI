import { CheckCircle2, Terminal, XCircle } from 'lucide-react';
import type { PostmanSummary } from '@/lib/types';

interface Props {
    summary: PostmanSummary | null;
    log: string;
}

export function PostmanResults({ summary, log }: Props) {
    if (!summary && !log) return null;

    const failed = summary?.details.filter((d) => !d.passed) ?? [];

    return (
        <div className="overflow-hidden rounded-lg border border-line bg-panel">
            {summary && (
                <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-xs font-semibold">
                    {summary.failedAssertions === 0 ? (
                        <CheckCircle2 className="size-4 text-pass" aria-hidden />
                    ) : (
                        <XCircle className="size-4 text-fail" aria-hidden />
                    )}
                    Newman: {summary.totalAssertions - summary.failedAssertions} dari {summary.totalAssertions} assertion lulus
                </div>
            )}

            {failed.length > 0 && (
                <ul className="max-h-56 divide-y divide-line overflow-y-auto">
                    {failed.slice(0, 30).map((item, idx) => (
                        <li key={idx} className="px-3 py-1.5 text-xs">
                            <span className="text-fg">{item.itemName}</span> <span className="text-muted">{item.assertion}</span>
                            {item.error && <span className="mt-0.5 block text-fail">{item.error}</span>}
                        </li>
                    ))}
                    {failed.length > 30 && <li className="px-3 py-1.5 text-xs text-muted">dan {failed.length - 30} gagal lain</li>}
                </ul>
            )}

            {log && (
                <div className="border-t border-line bg-black/40">
                    <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-muted">
                        <Terminal className="size-3.5" aria-hidden />
                        Keluaran terakhir
                    </div>
                    <pre
                        aria-live="polite"
                        className="max-h-40 overflow-auto px-3 pb-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-pass"
                    >
                        {log}
                    </pre>
                </div>
            )}
        </div>
    );
}
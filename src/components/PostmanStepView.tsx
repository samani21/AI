'use client';

import { useState } from 'react';
import { CheckCircle2, Copy, TriangleAlert, XCircle } from 'lucide-react';
import type { PostmanKV, PostmanStep } from '@/lib/types';

const PRE =
    'max-h-64 overflow-auto rounded-md border border-line bg-black/40 p-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all text-fg';

const formatSize = (bytes: number): string => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);

function KvList({ items }: { items: PostmanKV[] }) {
    if (items.length === 0) return <p className="text-muted">(kosong)</p>;
    return (
        <ul className="space-y-0.5 font-mono text-[11px]">
            {items.map((h, i) => (
                <li key={i} className="break-all">
                    <span className="text-muted">{h.key}:</span> {h.value}
                </li>
            ))}
        </ul>
    );
}

export function PostmanStepView({ step }: { step: PostmanStep }) {
    const [copied, setCopied] = useState(false);

    const statusLabel = step.status === null ? 'Tidak ada respons' : `${step.status} ${step.statusText}`.trim();

    const copyBody = async () => {
        try {
            await navigator.clipboard.writeText(step.responseBody);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div className="space-y-3 rounded-md border border-line bg-panel p-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {step.passed ? (
                    <CheckCircle2 className="size-4 text-pass" aria-label="Lulus" />
                ) : (
                    <XCircle className="size-4 text-fail" aria-label="Gagal" />
                )}
                <span className="font-semibold text-fg">{statusLabel}</span>
                {step.timeMs !== null && <span className="text-muted">{step.timeMs} ms</span>}
                {step.sizeBytes !== null && <span className="text-muted">{formatSize(step.sizeBytes)}</span>}
            </div>

            {step.error && (
                <div className="space-y-1">
                    <p className="break-all text-fail">{step.error}</p>
                    {step.status === null && (
                        <p className="text-muted">Cek apakah BE sedang jalan dan baseUrl di Env Postman atau Pengaturan sudah benar.</p>
                    )}
                </div>
            )}

            {step.unresolved.length > 0 && (
                <p className="flex items-start gap-1.5 text-sun">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                        Belum terisi: <span className="font-mono">{step.unresolved.join(', ')}</span>. Isi di Env Postman atau
                        jalankan dulu request yang mengisinya.
                    </span>
                </p>
            )}

            {step.scriptErrors.map((msg, i) => (
                <p key={i} className="break-all text-fail">
                    {msg}
                </p>
            ))}

            {step.assertions.length > 0 && (
                <ul className="space-y-1">
                    {step.assertions.map((a, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                            {a.passed ? (
                                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-pass" aria-label="Lulus" />
                            ) : (
                                <XCircle className="mt-0.5 size-3.5 shrink-0 text-fail" aria-label="Gagal" />
                            )}
                            <span className="text-muted">
                                <span className="text-fg">{a.name}</span>
                                {a.error && <span className="mt-0.5 block text-fail">{a.error}</span>}
                            </span>
                        </li>
                    ))}
                </ul>
            )}

            <details>
                <summary className="cursor-pointer text-muted hover:text-fg">Request terkirim</summary>
                <div className="mt-2 space-y-2">
                    <div className="break-all font-mono text-[11px]">
                        <span className="text-sun">{step.method}</span> {step.url}
                    </div>
                    <KvList items={step.requestHeaders} />
                    {step.requestBody && <pre className={PRE}>{step.requestBody}</pre>}
                </div>
            </details>

            <details open>
                <summary className="cursor-pointer text-muted hover:text-fg">Body respons</summary>
                <div className="mt-2 space-y-2">
                    <button
                        type="button"
                        className="flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-[11px] text-muted hover:text-fg"
                        onClick={copyBody}
                    >
                        <Copy className="size-3" aria-hidden />
                        {copied ? 'Tersalin' : 'Salin'}
                    </button>
                    <pre className={PRE}>{step.responseBody || '(kosong)'}</pre>
                    {step.bodyTruncated && <p className="text-muted">Body dipotong karena terlalu panjang.</p>}
                </div>
            </details>

            <details>
                <summary className="cursor-pointer text-muted hover:text-fg">Header respons</summary>
                <div className="mt-2">
                    <KvList items={step.responseHeaders} />
                </div>
            </details>
        </div>
    );
}
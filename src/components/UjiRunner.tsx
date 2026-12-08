'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { parseUjiHash } from '@/lib/ujiBot';
import { runUjiFromHash, type UjiView } from '@/lib/ujiRun';

/** Pelari hanya aktif di mode dev. Di build production komponen ini tidak melakukan apa pun. */
const ENABLED = process.env.NODE_ENV !== 'production';

function statusText(view: UjiView): string {
    if (view.phase === 'starting') return 'Menyiapkan uji...';
    if (view.phase === 'running') return `Langkah ${Math.min(view.index + 1, view.total)} dari ${view.total}`;
    return view.passed
        ? 'LULUS. Hasil dikirim ke Orkestrator, tab ini boleh ditutup.'
        : 'GAGAL. Hasil dikirim ke Orkestrator, lihat log di bawah.';
}

/** Menjalankan uji bila alamat memuat #uji=paket.nomor, dan menampilkan panel kecil berisi progresnya. */
export function UjiRunner() {
    const [view, setView] = useState<UjiView | null>(null);

    useEffect(() => {
        if (!ENABLED) return;
        const parsed = parseUjiHash(window.location.hash);
        if (!parsed) return;
        let cancelled = false;
        void runUjiFromHash({
            ref: parsed.ref,
            repoId: parsed.repoId,
            isCancelled: () => cancelled,
            onUpdate: setView,
        });
        return () => {
            cancelled = true;
        };
    }, []);

    if (!view) return null;

    const tone = view.phase === 'done' ? (view.passed ? 'text-pass' : 'text-fail') : 'text-muted';

    return (
        <div
            data-uji-panel=""
            role="status"
            aria-live="polite"
            className="fixed right-4 bottom-4 z-[100] w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-panel p-3.5 text-xs shadow-xl"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-fg">Uji {view.id}</p>
                    {view.judul && <p className="truncate text-muted">{view.judul}</p>}
                </div>
                <button
                    type="button"
                    aria-label="Tutup panel uji"
                    onClick={() => setView(null)}
                    className="rounded-lg p-1 text-muted transition-colors hover:text-fg"
                >
                    <X className="size-4" aria-hidden />
                </button>
            </div>
            <p className={`mt-2 font-medium ${tone}`}>{statusText(view)}</p>
            <pre className="mt-2 max-h-40 overflow-auto font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap text-muted">
                {view.logs.slice(-8).join('\n')}
            </pre>
        </div>
    );
}

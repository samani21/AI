'use client';

import { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
    command: string;
    reason: string;
    repoName: string;
    onCancel: () => void;
    onConfirm: () => void;
}

/** Dialog konfirmasi untuk perintah yang mengubah dependensi atau database. Esc dan klik di luar membatalkan. */
export function TerminalConfirm({ command, reason, repoName, onCancel, onConfirm }: Props) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onCancel]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-4 backdrop-blur-sm sm:items-center"
            onClick={onCancel}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="terminal-confirm-title"
                aria-describedby="terminal-confirm-reason"
                className="card-surface w-full max-w-md min-w-0 rounded-2xl border border-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-fail/10 text-fail">
                        <ShieldAlert className="size-5" aria-hidden />
                    </span>
                    <h2 id="terminal-confirm-title" className="font-display text-lg font-semibold text-fg">
                        Jalankan perintah ini?
                    </h2>
                </div>

                <p className="mt-4 text-xs text-muted">Repo: {repoName}</p>
                <p className="mt-1.5 rounded-xl border border-line bg-ink/60 px-3 py-2.5 font-mono text-sm break-all text-fg">
                    {command}
                </p>
                <p id="terminal-confirm-reason" className="mt-3 text-sm leading-relaxed text-muted">
                    {reason}
                </p>

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button size="md" autoFocus onClick={onCancel}>
                        Batal
                    </Button>
                    <Button size="md" variant="danger" onClick={onConfirm}>
                        Ya, jalankan
                    </Button>
                </div>
            </div>
        </div>
    );
}

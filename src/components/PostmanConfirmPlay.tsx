'use client';

import { useEffect } from 'react';
import { AlertTriangle, Play } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
    /** Nama request, folder, atau "seluruh collection" untuk tampilan. */
    label: string;
    count: number;
    production: boolean;
    /** Nama request berisiko (mengandung HATI-HATI) yang ikut dijalankan. */
    dangerNames: string[];
    onConfirm: () => void;
    onCancel: () => void;
}

/** Dialog konfirmasi sebelum Jalankan. Esc dan klik di luar membatalkan; fokus awal di Batal. */
export function PostmanConfirmPlay({ label, count, production, dangerNames, onConfirm, onCancel }: Props) {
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
                aria-labelledby="postman-play-title"
                aria-describedby="postman-play-reason"
                className="card-surface w-full max-w-md min-w-0 rounded-2xl border border-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center gap-3">
                    <span
                        className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                            production ? 'bg-fail/10 text-fail' : 'bg-raised text-fg'
                        }`}
                    >
                        {production ? <AlertTriangle className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
                    </span>
                    <h2 id="postman-play-title" className="font-display text-lg font-semibold text-fg">
                        {production ? 'Jalankan di Production?' : 'Jalankan request?'}
                    </h2>
                </div>

                <p className="mt-4 rounded-xl border border-line bg-ink/60 px-3 py-2.5 font-mono text-sm break-all text-fg">
                    {label} ({count} request)
                </p>

                <div id="postman-play-reason" className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
                    {production && (
                        <p className="text-fail">Env Production aktif: request akan menyentuh server production.</p>
                    )}
                    {dangerNames.length > 0 && (
                        <div>
                            <p>Berisi request yang menghapus data:</p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-5 font-mono text-xs break-all text-fg">
                                {dangerNames.map((name) => (
                                    <li key={name}>{name}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {!production && dangerNames.length === 0 && <p>Semua request di atas akan dikirim ke env Local.</p>}
                </div>

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button size="md" autoFocus onClick={onCancel}>
                        Batal
                    </Button>
                    <Button
                        size="md"
                        variant={production ? 'danger' : 'primary'}
                        icon={<Play className="size-3.5" aria-hidden />}
                        onClick={onConfirm}
                    >
                        {production ? 'Ya, jalankan di Production' : 'Jalankan'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

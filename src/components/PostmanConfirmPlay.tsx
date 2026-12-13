'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Play } from 'lucide-react';
import { Button } from './ui/Button';

const SKIP_KEY = 'bot-postman-skip-prod-until';
const SKIP_MS = 30 * 60 * 1000;

function isSkipped(): boolean {
    try {
        return Number(window.sessionStorage.getItem(SKIP_KEY)) > Date.now();
    } catch {
        return false;
    }
}

function startSkip() {
    try {
        window.sessionStorage.setItem(SKIP_KEY, String(Date.now() + SKIP_MS));
    } catch {
        // Penyimpanan ditolak browser: konfirmasi tetap muncul seperti biasa.
    }
}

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
    const canSkip = production && count === 1 && dangerNames.length === 0;
    const [auto] = useState(() => canSkip && isSkipped());
    const [skip, setSkip] = useState(false);
    // Penjaga supaya request tidak terkirim dua kali (effect dijalankan ulang di mode dev).
    const sent = useRef(false);

    useEffect(() => {
        if (!auto || sent.current) return;
        sent.current = true;
        onConfirm();
    }, [auto, onConfirm]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onCancel]);

    if (auto) return null;

    const confirm = () => {
        if (canSkip && skip) startSkip();
        onConfirm();
    };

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

                {canSkip && (
                    <label className="mt-4 flex min-h-10 items-center gap-2 text-sm text-fg">
                        <input
                            type="checkbox"
                            checked={skip}
                            className="size-4 accent-[var(--color-sun)]"
                            onChange={(e) => setSkip(e.target.checked)}
                        />
                        Jangan tampilkan lagi selama 30 menit
                    </label>
                )}

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button size="md" autoFocus onClick={onCancel}>
                        Batal
                    </Button>
                    <Button
                        size="md"
                        variant={production ? 'danger' : 'primary'}
                        icon={<Play className="size-3.5" aria-hidden />}
                        onClick={confirm}
                    >
                        {production ? 'Ya, jalankan di Production' : 'Jalankan'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

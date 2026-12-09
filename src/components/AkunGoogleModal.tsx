'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Mail, Plus, Trash2, X } from 'lucide-react';
import { useAkunGoogle } from '@/hooks/useAkunGoogle';
import type { GoogleAccount } from '@/lib/akunGoogleTypes';
import { Toast, useToast } from './Toast';
import { Button } from './ui/Button';
import { Field, TextInput } from './ui/Field';

const TIME_FORMAT = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function markedLabel(account: GoogleAccount): string {
    if (!account.markedAt) return 'Belum pernah ditandai';
    const text = `Terakhir ditandai: ${TIME_FORMAT.format(new Date(account.markedAt))}`;
    return account.active ? text : `${text} · nonaktif`;
}

interface Props {
    onClose: () => void;
}

/** Modal daftar akun Google (email saja). Centang = sudah ditandai; mati sendiri 5 jam setelah terakhir ditandai. Esc dan klik di luar menutup. */
export function AkunGoogleModal({ onClose }: Props) {
    const { toast, show } = useToast();
    const { accounts, loading, busy, error, add, remove, mark } = useAkunGoogle(show);
    const [email, setEmail] = useState('');

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!email.trim()) return;
        if (await add(email)) setEmail('');
    };

    return (
        <>
            <div className="fixed inset-0 z-50 flex overflow-y-auto bg-ink/70 p-4 backdrop-blur-sm" onClick={onClose}>
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="akun-google-title"
                    className="card-surface m-auto w-full max-w-md min-w-0 rounded-2xl border border-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sun/15 text-sun">
                                <Mail className="size-5" aria-hidden />
                            </span>
                            <h2 id="akun-google-title" className="font-display text-lg font-semibold text-fg">
                                Akun Google
                            </h2>
                        </div>
                        <Button
                            variant="ghost"
                            aria-label="Tutup"
                            icon={<X className="size-4" aria-hidden />}
                            onClick={onClose}
                        />
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-muted">
                        Centang akun yang sudah ditandai. Tanda mati sendiri 5 jam setelah terakhir ditandai.
                    </p>

                    <form onSubmit={submit} className="mt-4 flex items-end gap-2">
                        <div className="min-w-0 flex-1">
                            <Field label="Email akun Google" htmlFor="akun-google-email">
                                <TextInput
                                    id="akun-google-email"
                                    type="email"
                                    inputMode="email"
                                    placeholder="nama@gmail.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </Field>
                        </div>
                        <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            loading={busy}
                            disabled={!email.trim()}
                            icon={<Plus className="size-4" aria-hidden />}
                        >
                            Tambah
                        </Button>
                    </form>

                    {error && (
                        <p role="alert" className="mt-3 text-xs text-fail">
                            {error}
                        </p>
                    )}

                    <div className="mt-4">
                        {loading && <p className="text-sm text-muted">Memuat...</p>}
                        {!loading && accounts.length === 0 && (
                            <p className="text-sm text-muted">Belum ada email. Isi kolom di atas lalu klik Tambah.</p>
                        )}
                        {!loading && accounts.length > 0 && (
                            <ul className="space-y-2 sm:max-h-80 sm:overflow-y-auto">
                                {accounts.map((account) => (
                                    <li
                                        key={account.email}
                                        className="flex items-center gap-1 rounded-xl border border-line bg-ink/40 pr-1.5"
                                    >
                                        <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 pl-3.5">
                                            <input
                                                type="checkbox"
                                                checked={account.active}
                                                disabled={busy}
                                                onChange={(e) => void mark(account.email, e.target.checked)}
                                                className="size-5 shrink-0 accent-sun"
                                            />
                                            <span className="min-w-0">
                                                <span className="block truncate font-mono text-sm text-fg">
                                                    {account.email}
                                                </span>
                                                <span
                                                    className={`block text-xs ${account.active ? 'text-pass' : 'text-muted'}`}
                                                >
                                                    {markedLabel(account)}
                                                </span>
                                            </span>
                                        </label>
                                        <Button
                                            variant="ghost"
                                            aria-label={`Hapus ${account.email}`}
                                            disabled={busy}
                                            icon={<Trash2 className="size-4" aria-hidden />}
                                            onClick={() => void remove(account.email)}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>
            <Toast toast={toast} />
        </>
    );
}

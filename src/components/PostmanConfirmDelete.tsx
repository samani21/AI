'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
    name: string;
    method: string;
    /** Nama folder induk untuk tampilan ('' bila request ada di akar collection). */
    folder: string;
    /** True bila ada draf endpoint yang belum disimpan dan akan ikut dibuang. */
    hasDrafts: boolean;
    /** Mengembalikan pesan error, atau null bila request sudah terhapus. */
    onConfirm: () => Promise<string | null>;
    onCancel: () => void;
}

/** Dialog konfirmasi hapus request. Esc dan klik di luar membatalkan, kecuali saat penghapusan berjalan. */
export function PostmanConfirmDelete({ name, method, folder, hasDrafts, onConfirm, onCancel }: Props) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !saving) onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onCancel, saving]);

    const confirm = async () => {
        setError(null);
        setSaving(true);
        const problem = await onConfirm();
        if (problem !== null) {
            setError(problem);
            setSaving(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-4 backdrop-blur-sm sm:items-center"
            onClick={() => {
                if (!saving) onCancel();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="postman-delete-title"
                aria-describedby="postman-delete-reason"
                className="card-surface w-full max-w-md min-w-0 rounded-2xl border border-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-fail/10 text-fail">
                        <Trash2 className="size-5" aria-hidden />
                    </span>
                    <h2 id="postman-delete-title" className="font-display text-lg font-semibold text-fg">
                        Hapus request ini?
                    </h2>
                </div>

                {folder !== '' && <p className="mt-4 text-xs text-muted">Folder: {folder}</p>}
                <p
                    className={`${folder === '' ? 'mt-4' : 'mt-1.5'} rounded-xl border border-line bg-ink/60 px-3 py-2.5 font-mono text-sm break-all text-fg`}
                >
                    {method} {name}
                </p>
                <p id="postman-delete-reason" className="mt-3 text-sm leading-relaxed text-muted">
                    Request dihapus dari berkas collection di repo BE dan tidak ada tombol batalkan. Urutan request lain di
                    folder yang sama ikut bergeser.
                </p>
                {hasDrafts && (
                    <p className="mt-2 text-sm leading-relaxed text-fail">
                        Ada perubahan endpoint yang belum disimpan. Semuanya ikut dibuang setelah request dihapus.
                    </p>
                )}
                {error !== null && (
                    <p role="alert" className="mt-3 text-xs text-fail">
                        {error}
                    </p>
                )}

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button size="md" autoFocus disabled={saving} onClick={onCancel}>
                        Batal
                    </Button>
                    <Button size="md" variant="danger" loading={saving} onClick={() => void confirm()}>
                        Ya, hapus
                    </Button>
                </div>
            </div>
        </div>
    );
}

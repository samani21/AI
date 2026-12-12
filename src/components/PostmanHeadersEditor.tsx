'use client';

import { Plus, Trash2 } from 'lucide-react';
import type { PostmanHeader } from '@/lib/types';
import { Button } from './ui/Button';

const INPUT =
    'rounded-lg border border-line bg-ink/60 px-2.5 py-2 font-mono text-xs text-fg placeholder:text-muted focus:border-sun focus:ring-4 focus:ring-sun/20 focus:outline-none sm:py-1.5';

/** Header yang berisi rahasia: nilainya sebaiknya variabel env, bukan teks asli. */
const SENSITIVE = /^(authorization|proxy-authorization|x-api-key|x-auth-token|cookie)$/i;

const TOKEN_HEADER: PostmanHeader = { key: 'Authorization', value: 'Bearer {{token}}', enabled: true };

interface Props {
    headers: PostmanHeader[];
    onPatch: (index: number, patch: Partial<PostmanHeader>) => void;
    onAdd: (header?: PostmanHeader) => void;
    onRemove: (index: number) => void;
    /** Catatan tambahan di bawah daftar (opsional). */
    hint?: string;
}

/** Di HP satu header jadi kartu kecil dua baris; mulai sm kembali satu baris empat kolom. */
export function PostmanHeadersEditor({ headers, onPatch, onAdd, onRemove, hint }: Props) {
    const authIndex = headers.findIndex((h) => h.key.trim().toLowerCase() === 'authorization');
    const auth = authIndex >= 0 ? headers[authIndex] : undefined;
    const authOn = auth?.enabled === true;
    const literalSecret = headers.some(
        (h) => h.enabled && SENSITIVE.test(h.key.trim()) && h.value.trim() !== '' && !h.value.includes('{{'),
    );

    const toggleToken = () => {
        if (auth) onPatch(authIndex, { enabled: !authOn });
        else onAdd(TOKEN_HEADER);
    };

    return (
        <div className="space-y-2">
            {headers.length === 0 && <p className="text-xs text-muted">Belum ada header.</p>}
            <ul className="space-y-2">
                {headers.map((header, index) => (
                    <li
                        key={index}
                        className="flex flex-col gap-2 rounded-xl border border-line bg-ink/30 p-2.5 sm:grid sm:grid-cols-[auto_1fr_2fr_auto] sm:items-center sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                    >
                        <div className="flex items-center gap-2 sm:contents">
                            <input
                                type="checkbox"
                                checked={header.enabled}
                                className="size-4 shrink-0 accent-[var(--color-sun)]"
                                aria-label={`Aktifkan header ${header.key || index + 1}`}
                                onChange={(e) => onPatch(index, { enabled: e.target.checked })}
                            />
                            <input
                                className={`min-w-0 flex-1 ${INPUT}`}
                                value={header.key}
                                placeholder="nama header"
                                aria-label="Nama header"
                                spellCheck={false}
                                autoComplete="off"
                                onChange={(e) => onPatch(index, { key: e.target.value })}
                            />
                            <button
                                type="button"
                                aria-label={`Hapus header ${header.key || index + 1}`}
                                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fail sm:order-last sm:size-7"
                                onClick={() => onRemove(index)}
                            >
                                <Trash2 className="size-4" aria-hidden />
                            </button>
                        </div>
                        <div className="flex items-center gap-2 sm:contents">
                            <input
                                className={`min-w-0 flex-1 ${INPUT}`}
                                value={header.value}
                                placeholder="nilai, mis. Bearer {{token}}"
                                aria-label="Nilai header"
                                spellCheck={false}
                                autoComplete="off"
                                onChange={(e) => onPatch(index, { value: e.target.value })}
                            />
                        </div>
                    </li>
                ))}
            </ul>

            <div className="flex flex-wrap gap-2">
                <Button icon={<Plus className="size-3.5" aria-hidden />} onClick={() => onAdd()}>
                    Header
                </Button>
                <Button
                    icon={authOn ? undefined : <Plus className="size-3.5" aria-hidden />}
                    onClick={toggleToken}
                >
                    {authOn ? 'Lepas token' : 'Pasang token'}
                </Button>
            </div>

            {literalSecret && (
                <p role="alert" className="text-[11px] text-fail">
                    Nilai header rahasia terlihat seperti teks asli. Pakai variabel env seperti {'{{token}}'}, karena
                    isi collection ikut tersimpan di repo.
                </p>
            )}
            <p className="text-[11px] text-muted">
                {hint ??
                    'Pasang token menambah Authorization: Bearer {{token}}; Lepas token hanya mematikan centangnya, barisnya tetap ada.'}
            </p>
        </div>
    );
}

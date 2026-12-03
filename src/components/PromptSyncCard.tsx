import { CheckCircle2, ListChecks, X } from 'lucide-react';
import type { SyncView } from '@/hooks/usePromptManager';
import type { SyncStatus } from '@/lib/promptSync';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    sync: SyncView;
    busy: string | null;
    onToggle: (id: string) => void;
    onSelectAll: () => void;
    onApply: () => void;
    onClose: () => void;
}

// Kelas Tailwind ditulis utuh supaya terdeteksi saat build.
const STATUS: Record<SyncStatus, { label: string; cls: string }> = {
    sama: { label: 'Sama', cls: 'border-line text-muted' },
    beda: { label: 'Beda', cls: 'border-amber-500/40 text-amber-400' },
    'belum-ada': { label: 'Belum ada', cls: 'border-rose-500/40 text-rose-400' },
};

export function PromptSyncCard({ sync, busy, onToggle, onSelectAll, onApply, onClose }: Props) {
    const changeable = sync.sections.filter((s) => s.status !== 'sama');
    const locked = busy !== null;
    const count = sync.selected.length;

    return (
        <Card
            title={`Sinkron aturan: ${sync.target}`}
            actions={
                <Button variant="ghost" disabled={locked} onClick={onClose} icon={<X className="size-3.5" aria-hidden />}>
                    Tutup
                </Button>
            }
        >
            <p className="text-xs text-muted">
                Dibandingkan dengan template terbaru memakai pengaturan repo <span className="font-mono text-fg">{sync.repoId}</span>{' '}
                dari project <span className="text-fg">{sync.project || '(tanpa nama)'}</span>. Bagian 11 hanya diganti mulai dari butir
                &quot;Alur kerja&quot; ke bawah (format update prompt); catatan Anda di atasnya tetap. Bagian 8 dan bagian isian manual
                tidak ikut disinkron. Tanggal Diperbarui di header ikut diganti, versi tidak. Cadangan dibuat sebelum menulis.
            </p>

            {changeable.length === 0 ? (
                <p role="status" className="mt-3 text-xs text-emerald-400">
                    Semua bagian aturan sudah sama dengan template.
                </p>
            ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button disabled={locked} onClick={onSelectAll} icon={<ListChecks className="size-4" aria-hidden />}>
                        Pilih semua yang beda
                    </Button>
                    <Button
                        variant="primary"
                        disabled={locked || count === 0}
                        loading={busy === 'SYNC_APPLY'}
                        onClick={onApply}
                        icon={<CheckCircle2 className="size-4" aria-hidden />}
                    >
                        {`Terapkan${count ? ` (${count})` : ''}`}
                    </Button>
                </div>
            )}

            <ul className="mt-3 space-y-2">
                {sync.sections.map((s) => {
                    const st = STATUS[s.status];
                    const canPick = s.status !== 'sama';
                    return (
                        <li key={s.id} className="rounded-md border border-line bg-ink p-3 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    id={`sync-${s.id}`}
                                    type="checkbox"
                                    className="size-4 accent-current"
                                    disabled={!canPick || locked}
                                    checked={sync.selected.includes(s.id)}
                                    onChange={() => onToggle(s.id)}
                                />
                                <label htmlFor={`sync-${s.id}`} className="min-w-0 flex-1 truncate font-mono text-fg" title={s.title}>
                                    {s.title}
                                </label>
                                <span className={`rounded border px-1.5 py-0.5 ${st.cls}`}>{st.label}</span>
                            </div>
                            {canPick && (
                                <details className="mt-2">
                                    <summary className="cursor-pointer text-muted">
                                        Lihat selisih (−{s.removed.length} / +{s.added.length} baris)
                                    </summary>
                                    <div className="mt-2 max-h-64 space-y-1 overflow-auto">
                                        {s.removed.map((l, i) => (
                                            <p key={`r${i}`} className="whitespace-pre-wrap break-words text-rose-400">
                                                − {l}
                                            </p>
                                        ))}
                                        {s.added.map((l, i) => (
                                            <p key={`a${i}`} className="whitespace-pre-wrap break-words text-emerald-400">
                                                + {l}
                                            </p>
                                        ))}
                                    </div>
                                </details>
                            )}
                        </li>
                    );
                })}
            </ul>
        </Card>
    );
}

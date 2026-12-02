import { Copy, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { CopyKind } from '@/hooks/usePromptManager';
import type { PromptState, PromptTarget } from '@/lib/promptTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    state: PromptState | null;
    loading: boolean;
    busy: string | null;
    onCopy: (kind: CopyKind) => void;
    onDelete: (target: PromptTarget) => void;
    onSync: (target: PromptTarget) => void;
}

// Kelas Tailwind ditulis utuh supaya terdeteksi saat build.
const COLORS = ['text-fe', 'text-be', 'text-sun', 'text-pm'];

export function PromptOverviewCard({ state, loading, busy, onCopy, onDelete, onSync }: Props) {
    const [confirming, setConfirming] = useState<PromptTarget | null>(null);
    const targets = (state?.targets ?? []).filter((t) => (state?.docs[t] ?? '').trim() !== '');
    const locked = busy !== null;

    return (
        <Card step={1} title="Prompt tersimpan">
            {loading && <p className="text-xs text-muted">Memuat...</p>}
            {!loading && targets.length === 0 && (
                <p className="text-xs text-muted">
                    Belum ada prompt. Tempel prompt di kartu Impor, diawali baris &quot;target: NAMA&quot; (contoh: target: BOT).
                </p>
            )}
            {state && targets.length > 0 && (
                <>
                    <ul className="space-y-2">
                        {targets.map((t, i) => {
                            const version = state.versions[t] ?? '';
                            return (
                                <li key={t} className="rounded-md border border-line bg-ink px-3 py-2 text-xs">
                                    <div className="flex items-center justify-between gap-3">
                                        <span className={`font-pixel ${COLORS[i % COLORS.length]}`}>{t}</span>
                                        <span className="truncate font-mono text-fg" title={version}>
                                            {version || 'tanpa baris Versi'}
                                        </span>
                                        <span className="shrink-0 text-muted">{(state.sections[t] ?? []).length} bagian</span>
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                        {confirming === t ? (
                                            <>
                                                <span className="text-rose-400">Hapus prompt {t}? Cadangan dibuat dulu.</span>
                                                <Button
                                                    variant="danger"
                                                    disabled={locked}
                                                    onClick={() => {
                                                        setConfirming(null);
                                                        onDelete(t);
                                                    }}
                                                >
                                                    Ya, hapus
                                                </Button>
                                                <Button variant="ghost" onClick={() => setConfirming(null)}>
                                                    Batal
                                                </Button>
                                            </>
                                        ) : (
                                            <>
                                                <Button onClick={() => onCopy(t)} icon={<Copy className="size-3.5" aria-hidden />}>
                                                    Salin {t}
                                                </Button>
                                                <Button
                                                    disabled={locked}
                                                    loading={busy === `SYNC:${t}`}
                                                    onClick={() => onSync(t)}
                                                    icon={<RefreshCw className="size-3.5" aria-hidden />}
                                                >
                                                    Sinkron
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    disabled={locked}
                                                    onClick={() => setConfirming(t)}
                                                    icon={<Trash2 className="size-3.5" aria-hidden />}
                                                >
                                                    Hapus
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="mt-3">
                        <Button variant="ghost" onClick={() => onCopy('ALL')} icon={<Copy className="size-3.5" aria-hidden />}>
                            Salin semua
                        </Button>
                    </div>
                </>
            )}
        </Card>
    );
}

import { Copy } from 'lucide-react';
import type { CopyKind } from '@/hooks/usePromptManager';
import type { PromptState } from '@/lib/promptTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    state: PromptState | null;
    loading: boolean;
    onCopy: (kind: CopyKind) => void;
}

// Kelas Tailwind ditulis utuh supaya terdeteksi saat build.
const COLORS = ['text-fe', 'text-be', 'text-sun', 'text-pm'];

function Row({ side, color, version, sections }: { side: string; color: string; version: string; sections: number }) {
    return (
        <li className="flex items-center justify-between gap-3 rounded-md border border-line bg-ink px-3 py-2 text-xs">
            <span className={`font-pixel ${color}`}>{side}</span>
            <span className="truncate font-mono text-fg" title={version}>
                {version || 'tanpa baris Versi'}
            </span>
            <span className="shrink-0 text-muted">{sections} bagian</span>
        </li>
    );
}

export function PromptOverviewCard({ state, loading, onCopy }: Props) {
    const ready = Boolean(state?.exists);
    return (
        <Card step={1} title="PROMPPANEL.md">
            {loading && <p className="text-xs text-muted">Memuat...</p>}
            {!loading && !ready && (
                <p className="text-xs text-muted">
                    Belum ada. Tempel prompt di kartu Impor, lalu klik Buat PROMPPANEL.md.
                </p>
            )}
            {state && ready && (
                <>
                    <ul className="space-y-2">
                        {state.targets.map((t, i) => {
                            const filled = (state.docs[t] ?? '').trim() !== '';
                            return filled ? (
                                <Row
                                    key={t}
                                    side={t}
                                    color={COLORS[i % COLORS.length]}
                                    version={state.versions[t] ?? ''}
                                    sections={(state.sections[t] ?? []).length}
                                />
                            ) : (
                                <li
                                    key={t}
                                    className="rounded-md border border-dashed border-line px-3 py-2 text-xs text-muted"
                                >
                                    Prompt {t} belum diimpor.
                                </li>
                            );
                        })}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {state.targets
                            .filter((t) => (state.docs[t] ?? '').trim() !== '')
                            .map((t) => (
                                <Button key={t} onClick={() => onCopy(t)} icon={<Copy className="size-3.5" aria-hidden />}>
                                    Salin {t}
                                </Button>
                            ))}
                        <Button variant="ghost" onClick={() => onCopy('ALL')} icon={<Copy className="size-3.5" aria-hidden />}>
                            Salin semua
                        </Button>
                    </div>
                </>
            )}
        </Card>
    );
}

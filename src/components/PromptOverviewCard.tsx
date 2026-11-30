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
    const hasCanvas = Boolean(state?.canvas.trim());
    return (
        <Card step={1} title="PROMPPANEL.md">
            {loading && <p className="text-xs text-muted">Memuat...</p>}
            {!loading && !ready && (
                <p className="text-xs text-muted">
                    Belum ada. Tempel prompt FE dan BE di kartu Impor, lalu klik Buat PROMPPANEL.md.
                </p>
            )}
            {state && ready && (
                <>
                    <ul className="space-y-2">
                        <Row side="FE" color="text-fe" version={state.versions.FE} sections={state.sections.FE.length} />
                        <Row side="BE" color="text-be" version={state.versions.BE} sections={state.sections.BE.length} />
                        {hasCanvas ? (
                            <Row
                                side="CANVAS"
                                color="text-sun"
                                version={state.versions.CANVAS}
                                sections={state.sections.CANVAS.length}
                            />
                        ) : (
                            <li className="rounded-md border border-dashed border-line px-3 py-2 text-xs text-muted">
                                Prompt CANVAS belum diimpor.
                            </li>
                        )}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Button onClick={() => onCopy('FE')} icon={<Copy className="size-3.5" aria-hidden />}>
                            Salin FE
                        </Button>
                        <Button onClick={() => onCopy('BE')} icon={<Copy className="size-3.5" aria-hidden />}>
                            Salin BE
                        </Button>
                        {hasCanvas && (
                            <Button onClick={() => onCopy('CANVAS')} icon={<Copy className="size-3.5" aria-hidden />}>
                                Salin CANVAS
                            </Button>
                        )}
                        <Button variant="ghost" onClick={() => onCopy('ALL')} icon={<Copy className="size-3.5" aria-hidden />}>
                            Salin semua
                        </Button>
                    </div>
                </>
            )}
        </Card>
    );
}
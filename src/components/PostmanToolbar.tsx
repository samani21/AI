import { Download, Play, RotateCcw, Save } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
    total: number;
    editedCount: number;
    busyAction: string | null;
    includeSecrets: boolean;
    persistVars: boolean;
    onToggleSecrets: (value: boolean) => void;
    onTogglePersist: (value: boolean) => void;
    onRun: () => void;
    onSave: () => void;
    onReload: () => void;
    onExport: (kind: 'collection' | 'environment') => void;
}

export function PostmanToolbar({
    total,
    editedCount,
    busyAction,
    includeSecrets,
    persistVars,
    onToggleSecrets,
    onTogglePersist,
    onRun,
    onSave,
    onReload,
    onExport,
}: Props) {
    const busy = busyAction !== null;

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    variant="primary"
                    disabled={busy}
                    loading={busyAction === 'PLAY_ALL'}
                    icon={<Play className="size-3.5" aria-hidden />}
                    onClick={onRun}
                >
                    Jalankan semua
                </Button>
                <Button disabled={busy} icon={<RotateCcw className="size-3.5" aria-hidden />} onClick={onReload}>
                    Muat ulang
                </Button>
                <span className="ml-auto text-[11px] text-muted">
                    {total} request{editedCount > 0 ? `, ${editedCount} diubah` : ''}
                </span>
            </div>

            <details>
                <summary className="cursor-pointer text-[11px] text-muted hover:text-fg">Lainnya</summary>
                <div className="mt-2 space-y-2">
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                        <input type="checkbox" checked={persistVars} onChange={(e) => onTogglePersist(e.target.checked)} />
                        Simpan variabel dari script ke env
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                        <input type="checkbox" checked={includeSecrets} onChange={(e) => onToggleSecrets(e.target.checked)} />
                        Sertakan token di ekspor env
                    </label>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            disabled={busy || editedCount === 0}
                            loading={busyAction === 'SAVE'}
                            icon={<Save className="size-3.5" aria-hidden />}
                            onClick={onSave}
                        >
                            Simpan semua perubahan
                        </Button>
                        <Button
                            disabled={busy}
                            loading={busyAction === 'EXPORT_collection'}
                            icon={<Download className="size-3.5" aria-hidden />}
                            onClick={() => onExport('collection')}
                        >
                            Ekspor collection
                        </Button>
                        <Button
                            disabled={busy}
                            loading={busyAction === 'EXPORT_environment'}
                            icon={<Download className="size-3.5" aria-hidden />}
                            onClick={() => onExport('environment')}
                        >
                            Ekspor env
                        </Button>
                    </div>
                </div>
            </details>
        </div>
    );
}

import { Download, Play, RotateCcw, Save } from 'lucide-react';
import { Button } from './ui/Button';

interface Props {
    postmanPath: string;
    total: number;
    editedCount: number;
    busyAction: string | null;
    includeSecrets: boolean;
    persistVars: boolean;
    /** True bila env belum disimpan: Play memakai env tersimpan. */
    blocked: boolean;
    onToggleSecrets: (value: boolean) => void;
    onTogglePersist: (value: boolean) => void;
    onRun: () => void;
    onSave: () => void;
    onReload: () => void;
    onExport: (kind: 'collection' | 'environment') => void;
}

export function PostmanToolbar({
    postmanPath,
    total,
    editedCount,
    busyAction,
    includeSecrets,
    persistVars,
    blocked,
    onToggleSecrets,
    onTogglePersist,
    onRun,
    onSave,
    onReload,
    onExport,
}: Props) {
    const busy = busyAction !== null;

    return (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-panel p-4">
            <div className="min-w-0 text-xs">
                <div className="font-semibold text-fg">Koleksi Postman</div>
                <div className="mt-1 truncate font-mono text-muted" title={postmanPath}>
                    {postmanPath}
                </div>
                <div className="mt-1 text-muted">
                    {total} request, {editedCount} diubah
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input type="checkbox" checked={persistVars} onChange={(e) => onTogglePersist(e.target.checked)} />
                    Simpan variabel dari script ke env
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input type="checkbox" checked={includeSecrets} onChange={(e) => onToggleSecrets(e.target.checked)} />
                    Sertakan token di env
                </label>
                <Button disabled={busy} icon={<RotateCcw className="size-3.5" aria-hidden />} onClick={onReload}>
                    Muat ulang
                </Button>
                <Button
                    disabled={busy || editedCount === 0}
                    loading={busyAction === 'SAVE'}
                    icon={<Save className="size-3.5" aria-hidden />}
                    onClick={onSave}
                >
                    Simpan ke collection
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
                <Button
                    disabled={busy || blocked}
                    loading={busyAction === 'PLAY_ALL'}
                    icon={<Play className="size-3.5" aria-hidden />}
                    onClick={onRun}
                >
                    Jalankan semua
                </Button>
            </div>
        </div>
    );
}
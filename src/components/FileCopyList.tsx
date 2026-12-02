import { Check, Copy } from 'lucide-react';
import { isCopyable, type ReadFileItem, type ReadStatus } from '@/lib/fileRequest';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    files: ReadFileItem[];
    repoTag: string;
    readyCount: number;
    copied: string;
    onCopy: (file: ReadFileItem) => void;
    onCopyAll: () => void;
}

// Kelas Tailwind ditulis utuh supaya terdeteksi saat build.
const STATUS: Record<ReadStatus, { label: string; cls: string }> = {
    ok: { label: 'Siap', cls: 'bg-emerald-500/15 text-emerald-400' },
    'tidak-ada': { label: 'Tidak ada', cls: 'bg-rose-500/15 text-rose-400' },
    diblokir: { label: 'Diblokir', cls: 'bg-rose-500/15 text-rose-400' },
    'terlalu-besar': { label: 'Terlalu besar', cls: 'bg-sun/15 text-sun' },
    'bukan-teks': { label: 'Bukan teks', cls: 'bg-sun/15 text-sun' },
    error: { label: 'Gagal', cls: 'bg-rose-500/15 text-rose-400' },
};

const lineCount = (s: string): number => s.split('\n').length;

export function FileCopyList({ files, repoTag, readyCount, copied, onCopy, onCopyAll }: Props) {
    return (
        <Card
            step={2}
            title="Salin ke chat"
            actions={
                <Button
                    disabled={readyCount === 0}
                    onClick={onCopyAll}
                    icon={
                        copied === '*' ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />
                    }
                >
                    Salin semua ({readyCount})
                </Button>
            }
        >
            {files.length === 0 ? (
                <p className="text-xs text-muted">
                    Belum ada berkas dibaca. Isi daftar di kartu kiri lalu tekan &quot;Baca berkas&quot;.
                </p>
            ) : (
                <ul className="space-y-2">
                    {files.map((f) => {
                        const st = STATUS[f.status];
                        return (
                            <li key={f.path} className="rounded-md border border-line bg-ink px-3 py-2 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="min-w-0 flex-1 truncate font-mono text-fg" title={f.path}>
                                        [{repoTag}] {f.path}
                                    </span>
                                    <span className={`shrink-0 rounded px-2 py-0.5 ${st.cls}`}>{st.label}</span>
                                    {isCopyable(f) && (
                                        <>
                                            <span className="shrink-0 text-muted">{lineCount(f.content ?? '')} baris</span>
                                            <Button
                                                onClick={() => onCopy(f)}
                                                icon={
                                                    copied === f.path ? (
                                                        <Check className="size-3.5" aria-hidden />
                                                    ) : (
                                                        <Copy className="size-3.5" aria-hidden />
                                                    )
                                                }
                                            >
                                                Salin
                                            </Button>
                                        </>
                                    )}
                                </div>
                                {f.message && <p className="mt-1.5 text-muted">{f.message}</p>}
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}

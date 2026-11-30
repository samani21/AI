import { CheckCircle2, ClipboardCopy, Copy, Search } from 'lucide-react';
import type { CopyKind } from '@/hooks/usePromptManager';
import type { OpResult, OpStatus, PromptUpdateResponse } from '@/lib/promptTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

const STATUS_STYLE: Record<OpStatus, { label: string; cls: string }> = {
    siap: { label: 'Siap', cls: 'border-emerald-500/40 text-emerald-400' },
    'sudah-ada': { label: 'Sudah ada', cls: 'border-line text-muted' },
    'tidak-ditemukan': { label: 'Tidak ditemukan', cls: 'border-rose-500/40 text-rose-400' },
    ambigu: { label: 'Ambigu', cls: 'border-amber-500/40 text-amber-400' },
    manual: { label: 'Manual', cls: 'border-amber-500/40 text-amber-400' },
};

interface Props {
    text: string;
    busy: string | null;
    preview: PromptUpdateResponse | null;
    exists: boolean;
    canvasExists: boolean;
    onChange: (v: string) => void;
    onCheck: () => void;
    onApply: () => void;
    onCopyText: (text: string, label: string) => void;
    onCopyPrompt: (kind: CopyKind) => void;
}

function ResultRow({ r, onCopyText }: { r: OpResult; onCopyText: Props['onCopyText'] }) {
    const style = STATUS_STYLE[r.status];
    const copyable = r.status === 'manual' || r.status === 'tidak-ditemukan' || r.status === 'ambigu';
    return (
        <li className="rounded-md border border-line bg-ink p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded border px-1.5 py-0.5 ${style.cls}`}>{style.label}</span>
                <span className="font-mono text-fg">
                    {r.op.target} · bagian {r.op.section} · {r.op.kind}
                </span>
            </div>
            {r.op.key && <p className="mt-1.5 break-words text-muted">Cari: {r.op.key}</p>}
            <p className="mt-1 text-muted">{r.detail}</p>
            {copyable && (
                <div className="mt-2">
                    <Button
                        variant="ghost"
                        onClick={() => onCopyText(r.op.raw, 'Isi perintah')}
                        icon={<ClipboardCopy className="size-3.5" aria-hidden />}
                    >
                        Salin isi
                    </Button>
                </div>
            )}
        </li>
    );
}

export function PromptUpdateCard({
    text,
    busy,
    preview,
    exists,
    canvasExists,
    onChange,
    onCheck,
    onApply,
    onCopyText,
    onCopyPrompt,
}: Props) {
    const results = preview?.results ?? [];
    const readyCount = results.filter((r) => r.status === 'siap').length;
    const canApply = Boolean(preview?.success) && !preview?.applied && readyCount > 0 && busy === null;

    return (
        <Card step={3} title="Update dari respons Claude">
            <label htmlFor="prompt-update-input" className="sr-only">
                Tempel respons Claude berisi perintah update prompt
            </label>
            <textarea
                id="prompt-update-input"
                value={text}
                onChange={(e) => onChange(e.target.value)}
                spellCheck={false}
                disabled={!exists}
                placeholder={
                    exists
                        ? 'Tempel respons Claude (blok ```prompt-update dengan target FE/BE/CANVAS, atau "PROMPT FE/BE/CANVAS" + "GANTI BAGIAN n").'
                        : 'Buat PROMPPANEL.md dulu.'
                }
                className="h-72 w-full resize-y rounded-md border border-line bg-ink p-3 font-mono text-xs leading-relaxed text-fg placeholder:text-muted/60 focus:border-sun/60 focus:outline-none disabled:opacity-50"
            />

            <div className="mt-3 flex flex-wrap gap-2">
                <Button
                    onClick={onCheck}
                    disabled={!exists || !text.trim() || busy !== null}
                    icon={<Search className="size-4" aria-hidden />}
                >
                    {busy === 'CHECK' ? 'Memeriksa...' : 'Periksa'}
                </Button>
                <Button onClick={onApply} disabled={!canApply} icon={<CheckCircle2 className="size-4" aria-hidden />}>
                    {busy === 'APPLY' ? 'Menerapkan...' : `Terapkan${readyCount ? ` (${readyCount})` : ''}`}
                </Button>
                <Button
                    onClick={() => onCopyPrompt('FE')}
                    disabled={!exists}
                    icon={<Copy className="size-4" aria-hidden />}
                >
                    Salin FE
                </Button>
                <Button
                    onClick={() => onCopyPrompt('BE')}
                    disabled={!exists}
                    icon={<Copy className="size-4" aria-hidden />}
                >
                    Salin BE
                </Button>
                {canvasExists && (
                    <Button onClick={() => onCopyPrompt('CANVAS')} icon={<Copy className="size-4" aria-hidden />}>
                        Salin CANVAS
                    </Button>
                )}
            </div>

            {results.length > 0 && (
                <>
                    <p className="mt-4 text-xs text-muted">
                        {results.length} operasi: {readyCount} siap,{' '}
                        {results.filter((r) => r.status === 'sudah-ada').length} sudah ada,{' '}
                        {results.filter((r) => r.status === 'manual' || r.status === 'tidak-ditemukan' || r.status === 'ambigu').length}{' '}
                        perlu dicek.
                        {preview?.applied && ' Sudah diterapkan.'}
                    </p>
                    <ul className="mt-2 space-y-2">
                        {results.map((r) => (
                            <ResultRow key={r.op.index} r={r} onCopyText={onCopyText} />
                        ))}
                    </ul>
                </>
            )}

            {(preview?.changes ?? []).length > 0 && (
                <div className="mt-4 space-y-2">
                    <p className="text-xs text-muted">Perubahan {preview?.applied ? 'yang ditulis' : 'yang akan ditulis'}:</p>
                    {preview?.changes?.map((c) => (
                        <details key={`${c.target}-${c.section}`} className="rounded-md border border-line bg-ink p-3 text-xs">
                            <summary className="cursor-pointer font-mono text-fg">
                                {c.target} · bagian {c.section} (−{c.removed.length} / +{c.added.length} baris)
                            </summary>
                            <div className="mt-2 max-h-64 space-y-1 overflow-auto">
                                {c.removed.map((l, i) => (
                                    <p key={`r${i}`} className="whitespace-pre-wrap break-words text-rose-400">
                                        − {l}
                                    </p>
                                ))}
                                {c.added.map((l, i) => (
                                    <p key={`a${i}`} className="whitespace-pre-wrap break-words text-emerald-400">
                                        + {l}
                                    </p>
                                ))}
                            </div>
                        </details>
                    ))}
                </div>
            )}
        </Card>
    );
}
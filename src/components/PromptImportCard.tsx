import { FileUp } from 'lucide-react';
import type { PromptTarget } from '@/lib/promptTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    exists: boolean;
    targets: PromptTarget[];
    values: Record<PromptTarget, string>;
    busy: boolean;
    onChange: (target: PromptTarget, v: string) => void;
    onImport: () => void;
}

function Area({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-xs text-muted">
                {label}
            </label>
            <textarea
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                spellCheck={false}
                placeholder="Tempel seluruh prompt di sini"
                className="h-40 w-full resize-y rounded-md border border-line bg-ink p-3 font-mono text-xs leading-relaxed text-fg placeholder:text-muted/60 focus:border-sun/60 focus:outline-none"
            />
        </div>
    );
}

export function PromptImportCard({ exists, targets, values, busy, onChange, onImport }: Props) {
    const anyFilled = targets.some((t) => (values[t] ?? '').trim() !== '');
    const canImport = anyFilled && !busy;
    return (
        <Card step={2} title={exists ? 'Impor ulang (opsional)' : 'Impor awal'}>
            <p className="mb-3 text-xs text-muted">
                {exists
                    ? 'Isi satu atau lebih untuk mengganti target itu saja (target baru boleh diimpor kapan saja). File lama dicadangkan ke prompt-backups/.'
                    : 'Tempel prompt yang utuh untuk satu atau lebih target. Target mengikuti id repo di project ini, ditambah CANVAS.'}
            </p>
            {targets.length === 0 ? (
                <p className="text-xs text-muted">Belum ada target. Tambahkan repo di Pengaturan.</p>
            ) : (
                <div className="space-y-3">
                    {targets.map((t) => (
                        <Area
                            key={t}
                            id={`import-${t}`}
                            label={`Prompt ${t}`}
                            value={values[t] ?? ''}
                            onChange={(v) => onChange(t, v)}
                        />
                    ))}
                </div>
            )}
            <div className="mt-3">
                <Button onClick={onImport} disabled={!canImport} icon={<FileUp className="size-4" aria-hidden />}>
                    {busy ? 'Menyimpan...' : exists ? 'Perbarui PROMPPANEL.md' : 'Buat PROMPPANEL.md'}
                </Button>
            </div>
        </Card>
    );
}

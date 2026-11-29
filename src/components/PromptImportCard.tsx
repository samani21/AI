import { FileUp } from 'lucide-react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    exists: boolean;
    fe: string;
    be: string;
    busy: boolean;
    onChangeFe: (v: string) => void;
    onChangeBe: (v: string) => void;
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

export function PromptImportCard({ exists, fe, be, busy, onChangeFe, onChangeBe, onImport }: Props) {
    const canImport = (exists ? Boolean(fe.trim() || be.trim()) : Boolean(fe.trim() && be.trim())) && !busy;
    return (
        <Card step={2} title={exists ? 'Impor ulang (opsional)' : 'Impor awal'}>
            <p className="mb-3 text-xs text-muted">
                {exists
                    ? 'Isi salah satu atau keduanya untuk mengganti sisi itu saja. File lama dicadangkan ke prompt-backups/.'
                    : 'Tempel prompt FE dan BE yang utuh. Keduanya wajib diisi untuk membuat file.'}
            </p>
            <div className="space-y-3">
                <Area id="import-fe" label="Prompt FE" value={fe} onChange={onChangeFe} />
                <Area id="import-be" label="Prompt BE" value={be} onChange={onChangeBe} />
            </div>
            <div className="mt-3">
                <Button onClick={onImport} disabled={!canImport} icon={<FileUp className="size-4" aria-hidden />}>
                    {busy ? 'Menyimpan...' : exists ? 'Perbarui PROMPPANEL.md' : 'Buat PROMPPANEL.md'}
                </Button>
            </div>
        </Card>
    );
}
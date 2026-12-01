import { FileUp } from 'lucide-react';
import { parseImport } from '@/lib/promptImport';
import type { PromptTarget } from '@/lib/promptTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    targets: PromptTarget[];
    value: string;
    busy: boolean;
    onChange: (v: string) => void;
    onImport: () => void;
}

export function PromptImportCard({ targets, value, busy, onChange, onImport }: Props) {
    const filled = value.trim() !== '';
    const parsed = parseImport(value);
    const canImport = filled && parsed.problem === null && !busy;

    let hint: { cls: string; text: string } | null = null;
    if (filled && parsed.problem !== null) {
        hint = { cls: 'text-amber-400', text: parsed.problem };
    } else if (filled && parsed.target) {
        hint = {
            cls: 'text-emerald-400',
            text: targets.includes(parsed.target)
                ? `Target ${parsed.target}: prompt lama diganti, cadangan dibuat.`
                : `Target ${parsed.target}: prompt baru.`,
        };
    }

    return (
        <Card step={2} title="Impor prompt">
            <p className="mb-3 text-xs text-muted">
                Awali dengan satu baris &quot;target: NAMA&quot; (contoh: target: BOT), lalu tempel seluruh prompt di bawahnya. Target baru
                dibuat otomatis; target yang sudah ada diganti dan berkas lamanya dicadangkan ke prompt-backups/.
            </p>
            <label htmlFor="prompt-import-input" className="sr-only">
                Tempel prompt lengkap dengan baris target di awal
            </label>
            <textarea
                id="prompt-import-input"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                spellCheck={false}
                placeholder={'target: BOT\n# PROMPT ...\n(tempel seluruh prompt di bawah baris target)'}
                className="h-56 w-full resize-y rounded-md border border-line bg-ink p-3 font-mono text-xs leading-relaxed text-fg placeholder:text-muted/60 focus:border-sun/60 focus:outline-none"
            />
            {hint && (
                <p role="status" className={`mt-2 text-xs ${hint.cls}`}>
                    {hint.text}
                </p>
            )}
            <div className="mt-3">
                <Button onClick={onImport} disabled={!canImport} icon={<FileUp className="size-4" aria-hidden />}>
                    {busy ? 'Menyimpan...' : 'Simpan prompt'}
                </Button>
            </div>
        </Card>
    );
}

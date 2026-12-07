import { useState } from 'react';
import { ClipboardPaste, Trash2 } from 'lucide-react';
import type { ParsedClaudeResponse } from '@/lib/claudeParser';
import { ROLE_DOT } from '@/lib/repoDefaults';
import type { RepoConfig } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

function Count({ value, label, dot }: { value: number; label: string; dot: string }) {
    return (
        <span className="flex items-center gap-2 rounded-full border border-line bg-raised/60 px-3 py-1.5 text-xs">
            <span className={`size-2 rounded-full ${dot}`} aria-hidden />
            <span className="font-mono text-fg">{value}</span>
            <span className="text-muted">{label}</span>
        </span>
    );
}

interface Props {
    value: string;
    parsed: ParsedClaudeResponse;
    repos: RepoConfig[];
    onChange: (value: string) => void;
    onClear: () => void;
    /** Baca clipboard dan isi kotak teks. Mengembalikan false bila kosong atau ditolak browser. */
    onPasteClipboard: () => Promise<boolean>;
}

export function PasteCard({ value, parsed, repos, onChange, onClear, onPasteClipboard }: Props) {
    const [pasteFailed, setPasteFailed] = useState(false);

    const handlePaste = async () => {
        setPasteFailed(!(await onPasteClipboard()));
    };

    return (
        <Card
            step={1}
            title="Jawaban Claude"
            actions={
                value ? (
                    <Button variant="ghost" onClick={onClear} icon={<Trash2 className="size-3.5" aria-hidden />}>
                        Kosongkan
                    </Button>
                ) : (
                    <Button variant="primary" onClick={handlePaste} icon={<ClipboardPaste className="size-3.5" aria-hidden />}>
                        Tempel
                    </Button>
                )
            }
        >
            <label htmlFor="claude-input" className="sr-only">
                Tempel jawaban lengkap dari Claude
            </label>
            <textarea
                id="claude-input"
                value={value}
                onChange={(e) => {
                    onChange(e.target.value);
                    setPasteFailed(false);
                }}
                spellCheck={false}
                placeholder="Tempel seluruh jawaban Claude di sini. File kode, daftar uji, dan perintah seed dikenali otomatis."
                className="h-48 w-full resize-y rounded-xl border border-line bg-raised/40 p-3.5 font-mono text-xs leading-relaxed text-fg placeholder:text-muted/60 focus:border-sun/60 focus:ring-4 focus:ring-sun/15 focus:outline-none sm:h-64"
            />
            {pasteFailed && (
                <p role="alert" className="mt-2 text-xs text-fail">
                    Clipboard kosong atau tidak bisa dibaca di sini. Tempel manual di kotak di atas.
                </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <Count value={parsed.files.length} label="file" dot="bg-sun" />
                {repos.map((repo) => (
                    <Count
                        key={repo.id}
                        value={parsed.tests[repo.id]?.length ?? 0}
                        label={`uji ${repo.id.toUpperCase()}`}
                        dot={ROLE_DOT[repo.role]}
                    />
                ))}
            </div>
            {value && (
                <p className="mt-3 text-xs text-muted">
                    Paket: <span className="text-fg">{parsed.packageTitle}</span>
                </p>
            )}
        </Card>
    );
}

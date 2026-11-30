import { Trash2 } from 'lucide-react';
import type { ParsedClaudeResponse } from '@/lib/claudeParser';
import { ROLE_DOT } from '@/lib/repoDefaults';
import type { RepoConfig } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

function Count({ value, label, dot }: { value: number; label: string; dot: string }) {
    return (
        <span className="flex items-center gap-2 rounded-lg border border-line bg-ink px-2.5 py-1.5 text-xs">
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
}

export function PasteCard({ value, parsed, repos, onChange, onClear }: Props) {
    return (
        <Card
            step={1}
            title="Jawaban Claude"
            actions={
                value && (
                    <Button variant="ghost" onClick={onClear} icon={<Trash2 className="size-3.5" />}>
                        Kosongkan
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
                onChange={(e) => onChange(e.target.value)}
                spellCheck={false}
                placeholder="Tempel seluruh jawaban Claude di sini (Ctrl+V). File kode, daftar uji, dan perintah seed dikenali otomatis."
                className="h-[28rem] w-full resize-y rounded-lg border border-line bg-ink p-3 font-mono text-xs leading-relaxed text-fg placeholder:text-muted/60 focus:border-sun/60 focus:outline-none lg:h-[calc(100vh-24rem)] lg:min-h-80"
            />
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
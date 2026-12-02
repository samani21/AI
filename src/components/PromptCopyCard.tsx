'use client';

import Link from 'next/link';
import { Copy } from 'lucide-react';
import type { CopyKind } from '@/hooks/usePromptManager';
import type { PromptTarget } from '@/lib/promptTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface Props {
    /** Target yang isinya sudah diimpor (sama dengan tombol salin di halaman Prompt). */
    targets: PromptTarget[];
    loading: boolean;
    onCopy: (kind: CopyKind) => unknown;
}

export function PromptCopyCard({ targets, loading, onCopy }: Props) {
    return (
        <Card step={1} title="Salin prompt">
            {loading ? (
                <p className="text-sm text-muted">Memuat prompt...</p>
            ) : targets.length === 0 ? (
                <p className="text-sm text-muted">
                    Belum ada prompt yang diimpor. Impor dulu di halaman{' '}
                    <Link href="/prompt" className="text-fg underline">
                        Prompt
                    </Link>
                    .
                </p>
            ) : (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Salin prompt per target">
                    {targets.map((t) => (
                        <Button
                            key={t}
                            size="sm"
                            aria-label={`Salin prompt ${t}`}
                            icon={<Copy className="size-3.5" aria-hidden />}
                            onClick={() => onCopy(t)}
                        >
                            {t}
                        </Button>
                    ))}
                    {targets.length > 1 && (
                        <Button
                            size="sm"
                            variant="primary"
                            aria-label="Salin semua prompt"
                            icon={<Copy className="size-3.5" aria-hidden />}
                            onClick={() => onCopy('ALL')}
                        >
                            Semua
                        </Button>
                    )}
                </div>
            )}
        </Card>
    );
}

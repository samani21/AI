'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Settings2 } from 'lucide-react';
import type { BotConfig } from '@/lib/types';
import { Button } from './ui/Button';

const NAV = [
    { href: '/', label: 'Orkestrator' },
    { href: '/postman', label: 'Postman' },
    { href: '/prompt', label: 'Prompt' },
] as const;

const repoName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

function PixelMark() {
    return (
        <svg viewBox="0 0 16 16" className="size-8" aria-hidden>
            <rect x="0" y="0" width="7" height="7" fill="var(--color-sun)" />
            <rect x="9" y="0" width="7" height="7" fill="var(--color-fe)" />
            <rect x="0" y="9" width="7" height="7" fill="var(--color-be)" />
            <rect x="9" y="9" width="7" height="7" fill="none" stroke="var(--color-line)" strokeWidth="1.5" />
        </svg>
    );
}

function RepoChip({ side, path, color }: { side: string; path: string; color: string }) {
    return (
        <span className="flex items-center gap-2 rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs">
            <span className={`font-pixel ${color}`}>{side}</span>
            <span className="font-mono text-muted" title={path}>
                {repoName(path)}
            </span>
        </span>
    );
}

interface Props {
    config?: BotConfig;
    onOpenSettings?: () => void;
}

export function AppHeader({ config, onOpenSettings }: Props) {
    const pathname = usePathname();

    return (
        <header className="border-b border-line bg-ink/90">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div className="flex items-center gap-3.5">
                    <PixelMark />
                    <div>
                        <h1 className="font-pixel text-xl leading-none text-fg">Media Pixel</h1>
                        <p className="mt-1.5 text-xs text-muted">Terapkan jawaban Claude, uji, lalu catat hasilnya</p>
                    </div>
                </div>

                <nav aria-label="Halaman" className="flex items-center gap-2">
                    {NAV.map((item) => {
                        const active = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={active ? 'page' : undefined}
                                className={`rounded-md border px-3 py-1.5 text-xs ${active ? 'border-sun/60 text-fg' : 'border-line text-muted hover:text-fg'
                                    }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex items-center gap-3">
                    {config && (
                        <div className="hidden items-center gap-2 md:flex">
                            <RepoChip side="BE" path={config.repoBe} color="text-be" />
                            <RepoChip side="FE" path={config.repoFe} color="text-fe" />
                        </div>
                    )}
                    {onOpenSettings && (
                        <Button size="md" icon={<Settings2 className="size-4" aria-hidden />} onClick={onOpenSettings}>
                            Pengaturan
                        </Button>
                    )}
                </div>
            </div>
        </header>
    );
}
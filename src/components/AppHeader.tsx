'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Settings2, Sparkles } from 'lucide-react';
import { ROLE_TEXT } from '@/lib/repoDefaults';
import type { BotConfig, RepoConfig } from '@/lib/types';
import { Button } from './ui/Button';
import { ThemeToggle } from './ThemeToggle';

const NAV = [
    { href: '/', label: 'Orkestrator' },
    { href: '/postman', label: 'Postman' },
    { href: '/database', label: 'Database' },
    { href: '/salin', label: 'Salin berkas' },
    { href: '/tasks', label: 'Tugas' },
    { href: '/prompt', label: 'Prompt' },
    { href: '/buat-prompt', label: 'Buat prompt' },
] as const;

const MAX_CHIPS = 3;
const repoName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

function Logo() {
    return (
        <div className="logo-glow grid size-10 place-items-center rounded-xl bg-linear-to-br from-sun to-fe text-ink">
            <Sparkles className="size-5" aria-hidden />
        </div>
    );
}

function RepoChip({ repo }: { repo: RepoConfig }) {
    return (
        <span className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs transition-colors hover:border-sun/40">
            <span className={`font-mono font-medium ${ROLE_TEXT[repo.role]}`}>{repo.id}</span>
            <span className="font-mono text-muted" title={repo.path}>
                {repoName(repo.path)}
            </span>
        </span>
    );
}

interface Props {
    config?: BotConfig;
    onOpenSettings?: () => void;
    /** Bilah tab project (opsional); tampil di atas baris header. */
    tabs?: ReactNode;
}

export function AppHeader({ config, onOpenSettings, tabs }: Props) {
    const pathname = usePathname();
    const nav = NAV.filter((item) => item.href !== '/postman' || !config || config.features.postman);
    const chips = config?.repos.slice(0, MAX_CHIPS) ?? [];
    const extra = (config?.repos.length ?? 0) - chips.length;

    return (
        <header className="sticky top-0 z-30 border-b border-line bg-ink/75 backdrop-blur-xl">
            {tabs}
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
                <div className="flex items-center gap-3.5">
                    <Logo />
                    <div>
                        <h1 className="bg-linear-to-r from-fg to-sun bg-clip-text font-display text-lg leading-none font-semibold text-transparent">
                            {config?.project || 'AI Bot Pribadi'}
                        </h1>
                        <p className="mt-1.5 text-xs text-muted">Terapkan jawaban Claude, uji, lalu catat hasilnya</p>
                    </div>
                </div>

                <nav aria-label="Halaman" className="flex items-center gap-1 rounded-xl border border-line bg-panel/70 p-1">
                    {nav.map((item) => {
                        const active = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={active ? 'page' : undefined}
                                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                                    active
                                        ? 'bg-sun/15 text-fg ring-1 ring-sun/30'
                                        : 'text-muted hover:bg-raised hover:text-fg'
                                }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex items-center gap-3">
                    {chips.length > 0 && (
                        <div className="hidden items-center gap-2 md:flex">
                            {chips.map((repo) => (
                                <RepoChip key={repo.id} repo={repo} />
                            ))}
                            {extra > 0 && <span className="text-xs text-muted">+{extra}</span>}
                        </div>
                    )}
                    <ThemeToggle />
                    {onOpenSettings && (
                        <Button size="md" icon={<Settings2 className="size-4" aria-hidden />} onClick={onOpenSettings}>
                            Pengaturan
                        </Button>
                    )}
                </div>
            </div>
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-linear-to-r from-transparent via-sun/40 to-transparent"
            />
        </header>
    );
}

'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Settings2, Sparkles } from 'lucide-react';
import { clearToken } from '@/lib/authClient';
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
        <div className="logo-glow grid size-9 shrink-0 place-items-center rounded-xl sm:size-10">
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
    const activeRef = useRef<HTMLAnchorElement | null>(null);
    const nav = NAV.filter((item) => item.href !== '/postman' || !config || config.features.postman);
    const chips = config?.repos.slice(0, MAX_CHIPS) ?? [];
    const extra = (config?.repos.length ?? 0) - chips.length;

    // Di mobile menu bisa digeser; halaman aktif dibawa ke tengah supaya selalu terlihat.
    useEffect(() => {
        activeRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }, [pathname]);

    const handleLogout = () => {
        clearToken();
        window.location.reload();
    };

    return (
        <header className="relative z-30 border-b border-line bg-ink/80 backdrop-blur-xl md:sticky md:top-0">
            {tabs}
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6 sm:py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-none lg:gap-3.5">
                    <Logo />
                    <div className="min-w-0">
                        <h1 className="truncate font-display text-base leading-none font-semibold text-fg sm:text-lg">
                            {config?.project || 'AI Bot Pribadi'}
                        </h1>
                        <p className="mt-1.5 hidden text-xs text-muted sm:block">
                            Terapkan jawaban Claude, uji, lalu catat hasilnya
                        </p>
                    </div>
                </div>

                <nav
                    aria-label="Halaman"
                    className="no-scrollbar order-last -mx-1 flex w-[calc(100%+0.5rem)] items-center gap-1 overflow-x-auto rounded-xl border border-line bg-panel/70 p-1 lg:order-none lg:mx-0 lg:w-auto"
                >
                    {nav.map((item) => {
                        const active = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                ref={active ? activeRef : undefined}
                                href={item.href}
                                aria-current={active ? 'page' : undefined}
                                className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-all lg:px-3 lg:py-1.5 ${
                                    active
                                        ? 'bg-sun/15 text-fg shadow-sm ring-1 ring-sun/30'
                                        : 'text-muted hover:bg-raised hover:text-fg'
                                }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
                        <Button
                            size="md"
                            aria-label="Pengaturan"
                            icon={<Settings2 className="size-4" aria-hidden />}
                            onClick={onOpenSettings}
                        >
                            <span className="hidden sm:inline">Pengaturan</span>
                        </Button>
                    )}
                    <Button
                        size="md"
                        variant="ghost"
                        aria-label="Keluar"
                        icon={<LogOut className="size-4" aria-hidden />}
                        onClick={handleLogout}
                    >
                        <span className="hidden sm:inline">Keluar</span>
                    </Button>
                </div>
            </div>
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-linear-to-r from-transparent via-sun/40 to-transparent"
            />
        </header>
    );
}

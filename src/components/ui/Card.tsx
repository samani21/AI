import type { ReactNode } from 'react';

interface CardProps {
    step?: number;
    title: string;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}

/** Kartu langkah. Nomor dipakai karena alur memang berurutan: tempel, terapkan, uji, catat. */
export function Card({ step, title, actions, children, className = '' }: CardProps) {
    return (
        <section className={`card-surface relative min-w-0 overflow-hidden rounded-2xl border border-line ${className}`}>
            <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-sun/60 to-transparent"
            />
            <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-raised/30 px-4 py-3 sm:px-5 sm:py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                    {step !== undefined && (
                        <span
                            aria-hidden
                            className="logo-glow grid size-7 shrink-0 place-items-center rounded-full bg-linear-to-br from-sun to-fe font-display text-sm font-semibold text-ink"
                        >
                            {step}
                        </span>
                    )}
                    <h2 className="min-w-0 font-display text-sm font-semibold text-fg sm:text-[0.95rem]">{title}</h2>
                </div>
                {actions}
            </header>
            <div className="p-4 sm:p-5">{children}</div>
        </section>
    );
}

import type { ReactNode } from 'react';

interface CardProps {
    step?: number;
    title: string;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}

/** Kartu langkah. Lencana nomor dan label "Langkah n" dipakai karena alur memang berurutan: tempel, terapkan, uji, catat. */
export function Card({ step, title, actions, children, className = '' }: CardProps) {
    return (
        <section className={`card-surface min-w-0 overflow-hidden rounded-2xl border border-line ${className}`}>
            <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 border-b border-line px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                    {step !== undefined && (
                        <span
                            aria-hidden
                            className="grid size-8 shrink-0 place-items-center rounded-lg bg-sun/15 font-mono text-sm font-semibold text-sun"
                        >
                            {step}
                        </span>
                    )}
                    <div className="min-w-0">
                        {step !== undefined && (
                            <p className="font-mono text-[11px] font-medium tracking-widest text-muted uppercase">
                                Langkah {step}
                            </p>
                        )}
                        <h2 className="min-w-0 font-display text-lg font-semibold text-fg sm:text-xl">{title}</h2>
                    </div>
                </div>
                {actions}
            </header>
            <div className="p-5 sm:p-6">{children}</div>
        </section>
    );
}

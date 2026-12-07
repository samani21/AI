import type { ReactNode } from 'react';

interface CardProps {
    step?: number;
    title: string;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}

/** Kartu langkah. Label kecil "Langkah n" dipakai karena alur memang berurutan: tempel, terapkan, uji, catat. */
export function Card({ step, title, actions, children, className = '' }: CardProps) {
    return (
        <section className={`card-surface min-w-0 overflow-hidden rounded-3xl border border-line ${className}`}>
            <header className="flex flex-wrap items-end justify-between gap-x-3 gap-y-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                    {step !== undefined && (
                        <p className="mb-1 font-mono text-[11px] font-medium tracking-widest text-sun uppercase">
                            Langkah {step}
                        </p>
                    )}
                    <h2 className="min-w-0 font-display text-lg font-semibold text-fg sm:text-xl">{title}</h2>
                </div>
                {actions}
            </header>
            <div className="p-5 sm:p-6">{children}</div>
        </section>
    );
}

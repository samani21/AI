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
        <section className={`rounded-lg border border-line bg-panel ${className}`}>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-3">
                    {step !== undefined && (
                        <span
                            aria-hidden
                            className="grid size-7 place-items-center rounded-sm border border-sun/40 bg-sun/10 font-pixel text-sm text-sun"
                        >
                            {step}
                        </span>
                    )}
                    <h2 className="text-sm font-semibold text-fg">{title}</h2>
                </div>
                {actions}
            </header>
            <div className="p-5">{children}</div>
        </section>
    );
}

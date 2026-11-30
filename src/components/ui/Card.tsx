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
        <section
            className={`rounded-xl border border-line bg-panel/85 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_18px_40px_-24px_rgba(0,0,0,0.8)] ${className}`}
        >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-3">
                    {step !== undefined && (
                        <span
                            aria-hidden
                            className="grid size-7 place-items-center rounded-full border border-sun/40 bg-sun/10 font-display text-sm font-semibold text-sun"
                        >
                            {step}
                        </span>
                    )}
                    <h2 className="font-display text-sm font-semibold text-fg">{title}</h2>
                </div>
                {actions}
            </header>
            <div className="p-5">{children}</div>
        </section>
    );
}
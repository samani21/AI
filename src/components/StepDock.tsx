'use client';

import { useEffect, useState } from 'react';
import { ClipboardPaste, FileCode2, ListChecks, Play } from 'lucide-react';

const STEPS = [
  { id: 'langkah-1', label: 'Tempel', icon: ClipboardPaste },
  { id: 'langkah-2', label: 'Terapkan', icon: FileCode2 },
  { id: 'langkah-3', label: 'Uji', icon: Play },
  { id: 'langkah-4', label: 'Catat', icon: ListChecks },
] as const;

interface Props {
  /** Penanda selesai per langkah, urut 1 sampai 4. */
  done: boolean[];
}

/** Bilah navigasi melayang: lompat antar langkah dan lihat mana yang sudah dikerjakan. */
export function StepDock({ done }: Props) {
  const [active, setActive] = useState<string>(STEPS[0].id);

  // Langkah yang melintasi garis tengah layar dianggap aktif.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: '-40% 0px -50% 0px' },
    );
    for (const step of STEPS) {
      const el = document.getElementById(step.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const go = (id: string) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <nav
      aria-label="Langkah"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <ol className="dock pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-full p-1.5">
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          const isActive = active === step.id;
          return (
            <li key={step.id} className="flex-1">
              <button
                type="button"
                aria-current={isActive ? 'step' : undefined}
                onClick={() => go(step.id)}
                className={`flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'bg-sun/15 text-fg' : 'text-muted hover:text-fg'
                }`}
              >
                <span className="relative">
                  <Icon className="size-4" aria-hidden />
                  {done[i] && (
                    <span
                      className="absolute -top-1 -right-1.5 size-2 rounded-full bg-pass ring-2 ring-panel"
                      aria-label="Sudah dikerjakan"
                    />
                  )}
                </span>
                {step.label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

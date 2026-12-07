'use client';

import { Check, ClipboardPaste, FileCheck2, FileCode2, Hourglass, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './ui/Button';

const STEPS = ['Tempel', 'Terapkan', 'Uji', 'Catat'] as const;
const NAMES = ['Tempel jawaban', 'Terapkan ke repo', 'Jalankan uji', 'Catat hasil'] as const;

export type ActionKind = 'paste' | 'apply' | 'check' | 'record' | 'wait';

export interface BarAction {
  kind: ActionKind;
  label: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
}

const ICONS: Record<ActionKind, ReactNode> = {
  paste: <ClipboardPaste className="size-4" aria-hidden />,
  apply: <FileCode2 className="size-4" aria-hidden />,
  check: <Play className="size-4" aria-hidden />,
  record: <FileCheck2 className="size-4" aria-hidden />,
  wait: <Hourglass className="size-4" aria-hidden />,
};

/** Gulir ke kartu langkah n (1 sampai 4). */
export function scrollToStep(n: number) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(`langkah-${n}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

interface Props {
  /** Penanda selesai per langkah, urut 1 sampai 4. */
  done: boolean[];
  /** Indeks langkah yang sedang dikerjakan (0 sampai 3). */
  current: number;
  action: BarAction;
  /** Dipanggil saat langkah n (1 sampai 4) diketuk. */
  onJump: (n: number) => void;
}

/**
 * Di HP: panel bawah dengan progres empat segmen dan satu tombol aksi.
 * Di desktop (lg): rel progres vertikal yang diletakkan di kolom kiri oleh induknya.
 */
export function ActionBar({ done, current, action, onJump }: Props) {
  return (
    <nav
      aria-label="Langkah"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pointer-events-auto lg:static lg:z-auto lg:p-0"
    >
      <div className="card-surface pointer-events-auto mx-auto max-w-2xl rounded-2xl border border-line p-3 backdrop-blur-xl max-lg:bg-panel/90 max-lg:shadow-2xl lg:max-w-none lg:p-4">
        {/* HP: segmen progres */}
        <div className="lg:hidden">
          <ol className="flex gap-1.5">
            {STEPS.map((label, i) => {
              const isDone = done[i] === true;
              const isCurrent = i === current;
              const tone = isDone ? 'bg-pass' : isCurrent ? 'bg-sun' : 'bg-line';
              return (
                <li key={label} className="flex-1">
                  <button
                    type="button"
                    aria-label={`Langkah ${i + 1}: ${label}${isDone ? ', sudah dikerjakan' : ''}`}
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => onJump(i + 1)}
                    className="flex h-6 w-full items-center"
                  >
                    <span className={`h-1.5 w-full rounded-full transition-colors ${tone}`} />
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-1 mb-2.5 px-0.5 text-xs text-muted">
            Langkah {current + 1} dari {STEPS.length}
            <span className="text-fg"> · {STEPS[current]}</span>
          </p>
        </div>

        {/* Desktop: rel vertikal */}
        <div className="hidden lg:block">
          <p className="mb-3 px-2 font-mono text-[11px] font-medium tracking-widest text-muted uppercase">Progres</p>
          <ol className="mb-4 space-y-1">
            {NAMES.map((name, i) => {
              const isDone = done[i] === true;
              const isCurrent = i === current;
              const badge = isDone
                ? 'border-pass/40 bg-pass/15 text-pass'
                : isCurrent
                  ? 'border-sun bg-sun text-on-sun'
                  : 'border-line bg-raised text-muted';
              return (
                <li key={name}>
                  <button
                    type="button"
                    aria-label={`Langkah ${i + 1}: ${name}${isDone ? ', sudah dikerjakan' : ''}`}
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => onJump(i + 1)}
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition-colors hover:bg-raised ${
                      isCurrent ? 'bg-raised/70 font-medium text-fg' : 'text-muted'
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`grid size-7 shrink-0 place-items-center rounded-full border font-mono text-xs font-semibold ${badge}`}
                    >
                      {isDone ? <Check className="size-3.5" /> : i + 1}
                    </span>
                    <span className="min-w-0 truncate">{name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <Button
          variant="primary"
          size="lg"
          className="w-full"
          icon={ICONS[action.kind]}
          loading={action.loading}
          disabled={action.disabled}
          onClick={action.onClick}
        >
          <span className="truncate">{action.label}</span>
        </Button>
      </div>
    </nav>
  );
}

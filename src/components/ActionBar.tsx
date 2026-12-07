'use client';

import { ClipboardPaste, FileCheck2, FileCode2, Hourglass, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './ui/Button';

const STEPS = ['Tempel', 'Terapkan', 'Uji', 'Catat'] as const;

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
  /** Dipanggil saat segmen langkah n (1 sampai 4) diketuk. */
  onJump: (n: number) => void;
}

/** Panel bawah: progres empat segmen, nama langkah sekarang, dan satu tombol aksi berikutnya. */
export function ActionBar({ done, current, action, onJump }: Props) {
  return (
    <nav
      aria-label="Langkah"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto mx-auto max-w-2xl rounded-3xl border border-line bg-panel/90 p-3 shadow-2xl backdrop-blur-xl">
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

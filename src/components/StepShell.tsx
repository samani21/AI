'use client';

import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  step: number;
  title: string;
  /** Ringkasan satu baris yang tampil saat langkah ditutup. */
  summary: string;
  done: boolean;
  open: boolean;
  /** Tombol Ciutkan hanya muncul bila langkah dibuka manual (bukan otomatis). */
  canClose: boolean;
  onOpen: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** Pembungkus langkah: terbuka penuh, atau ringkas satu baris. Isi tetap ada di halaman agar state tidak hilang. */
export function StepShell({ step, title, summary, done, open, canClose, onOpen, onClose, children }: Props) {
  return (
    <div id={`langkah-${step}`} className="min-w-0 scroll-mt-4 md:scroll-mt-36">
      {!open && (
        <button
          type="button"
          aria-expanded={false}
          onClick={onOpen}
          className="card-surface card-hover flex w-full items-center gap-3.5 rounded-2xl border border-line px-4 py-3.5 text-left enabled:active:scale-[0.99]"
        >
          <span
            aria-hidden
            className={`grid size-9 shrink-0 place-items-center rounded-lg font-mono text-sm font-semibold ${
              done ? 'bg-pass/15 text-pass' : 'bg-raised text-muted'
            }`}
          >
            {done ? <Check className="size-4" /> : step}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-sm font-semibold text-fg">{title}</span>
            <span className="block truncate text-xs text-muted">{summary}</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      )}

      <div hidden={!open}>
        {children}
        {canClose && (
          <div className="mt-2 flex justify-center">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-xl px-4 text-xs font-medium text-muted transition-colors hover:bg-raised hover:text-fg"
            >
              Ciutkan langkah {step}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'error';

export interface ToastState {
  id: number;
  message: string;
  variant: ToastVariant;
}

const DURATION_MS = 3000;

/** State toast: `show` menampilkan pesan, hilang sendiri setelah 3 detik. */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = useCallback((message: string, variant: ToastVariant = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    counter.current += 1;
    setToast({ id: counter.current, message, variant });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  return { toast, show };
}

interface Props {
  toast: ToastState | null;
}

/** Pemberitahuan singkat di atas layar. Wadahnya selalu ada supaya pembaca layar ikut mengumumkan pesan baru. */
export function Toast({ toast }: Props) {
  const ok = toast?.variant === 'success';
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))]"
    >
      {toast && (
        <div
          key={toast.id}
          className={`pointer-events-auto flex max-w-md min-w-0 items-start gap-2.5 rounded-xl border bg-panel px-4 py-3 text-sm text-fg shadow-2xl ${
            ok ? 'border-pass/40' : 'border-fail/40'
          }`}
        >
          {ok ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-pass" aria-hidden />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0 text-fail" aria-hidden />
          )}
          <span className="min-w-0 break-words">{toast.message}</span>
        </div>
      )}
    </div>
  );
}

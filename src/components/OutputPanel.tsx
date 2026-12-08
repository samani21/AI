import { Loader2, Terminal } from 'lucide-react';

interface Props {
  logs: string;
  busyAction: string | null;
}

/** Keluaran terakhir dari Play, Tes di Chrome, dan Catat hasil. */
export function OutputPanel({ logs, busyAction }: Props) {
  const busy = busyAction !== null;
  if (!logs && !busy) return null;

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-black/40">
      <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-xs text-muted">
        {busy ? (
          <Loader2 className="size-3.5 animate-spin text-sun" aria-hidden />
        ) : (
          <Terminal className="size-3.5" aria-hidden />
        )}
        {busy ? 'Sedang berjalan...' : 'Keluaran terakhir'}
      </div>
      <pre aria-live="polite" className="max-h-56 overflow-auto p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-pass">
        {logs}
      </pre>
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { postJson } from '@/lib/client';
import type { TerminalEntry, TerminalResponse } from '@/lib/terminalTypes';

const MAX_ENTRIES = 20;

type EntryPatch = Partial<Pick<TerminalEntry, 'status' | 'log' | 'exitCode' | 'durationMs' | 'timedOut'>>;

/** Riwayat perintah terminal milik satu tab project. Riwayat hanya di memori: hilang saat refresh atau pindah tab. */
export function useTerminal(tabId: string) {
    const [entries, setEntries] = useState<TerminalEntry[]>([]);
    const [busy, setBusy] = useState(false);
    const counter = useRef(0);

    const patch = (id: number, change: EntryPatch) =>
        setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...change } : e)));

    const run = async (repoId: string, command: string, confirm: boolean): Promise<void> => {
        counter.current += 1;
        const id = counter.current;
        setBusy(true);
        setEntries((prev) =>
            [
                { id, repoId, command, status: 'berjalan' as const, log: '', exitCode: null, durationMs: null, timedOut: false },
                ...prev,
            ].slice(0, MAX_ENTRIES),
        );
        try {
            const res = await postJson<TerminalResponse>('/api/terminal', { tabId, repoId, command, confirm });
            if (!res.success) {
                patch(id, { status: 'ditolak', log: res.message ?? 'Perintah ditolak oleh server.' });
                return;
            }
            patch(id, {
                status: res.passed ? 'selesai' : 'gagal',
                log: res.log ?? '',
                exitCode: res.exitCode ?? null,
                durationMs: res.durationMs ?? null,
                timedOut: res.timedOut === true,
            });
        } catch {
            patch(id, { status: 'gagal', log: 'Gagal menghubungi server.' });
        } finally {
            setBusy(false);
        }
    };

    const clear = () => setEntries([]);

    return { entries, busy, run, clear };
}

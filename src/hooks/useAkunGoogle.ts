'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AkunGoogleResponse, GoogleAccount } from '@/lib/akunGoogleTypes';
import { postJson } from '@/lib/client';

type Notify = (message: string, variant?: 'success' | 'error') => void;

const ENDPOINT = '/api/akun-google';

const reason = (err: unknown): string => (err instanceof Error ? err.message : 'Tidak bisa menghubungi server.');

/** Daftar akun Google: dimuat sekali saat dipasang (modal dibuka), lalu tiap aksi memuat ulang daftar dari server. */
export function useAkunGoogle(notify: Notify) {
    const [accounts, setAccounts] = useState<GoogleAccount[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        postJson<AkunGoogleResponse>(ENDPOINT, { action: 'list' })
            .then((res) => {
                if (cancelled) return;
                if (res.success) setAccounts(res.accounts ?? []);
                else setError(res.message ?? 'Gagal memuat daftar akun.');
            })
            .catch((err: unknown) => {
                if (!cancelled) setError(reason(err));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const send = useCallback(
        async (body: Record<string, unknown>, success: string): Promise<boolean> => {
            setBusy(true);
            try {
                const res = await postJson<AkunGoogleResponse>(ENDPOINT, body);
                if (res.success) {
                    setAccounts(res.accounts ?? []);
                    setError('');
                    notify(success, 'success');
                    return true;
                }
                notify(res.message ?? 'Permintaan gagal.', 'error');
                return false;
            } catch (err: unknown) {
                notify(reason(err), 'error');
                return false;
            } finally {
                setBusy(false);
            }
        },
        [notify],
    );

    const add = useCallback((email: string) => send({ action: 'add', email }, 'Email ditambahkan.'), [send]);
    const remove = useCallback((email: string) => send({ action: 'delete', email }, 'Email dihapus.'), [send]);
    const mark = useCallback(
        (email: string, marked: boolean) =>
            send({ action: 'mark', email, marked }, marked ? 'Email ditandai.' : 'Tanda dimatikan.'),
        [send],
    );

    return { accounts, loading, busy, error, add, remove, mark };
}

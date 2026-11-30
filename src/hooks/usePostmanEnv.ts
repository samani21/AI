'use client';

import { useEffect, useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import { mergeImported, parseEnvImport } from '@/lib/postmanEnvParse';
import type { PostmanEnvResponse, PostmanEnvVar } from '@/lib/types';

async function fetchEnv(): Promise<{ vars: PostmanEnvVar[]; error: string }> {
    try {
        const data = await postJson<PostmanEnvResponse>('/api/postman/env', { action: 'load' });
        return { vars: data.variables ?? [], error: data.success ? '' : (data.message ?? 'Gagal memuat env.') };
    } catch (err: unknown) {
        return { vars: [], error: errorMessage(err, 'Gagal memuat env.') };
    }
}

export function usePostmanEnv() {
    const [vars, setVars] = useState<PostmanEnvVar[]>([]);
    const [ready, setReady] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        let cancelled = false;
        fetchEnv().then((result) => {
            if (cancelled) return;
            setVars(result.vars);
            if (result.error) setMessage(result.error);
            setReady(true);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    /** Muat ulang dari server (mis. setelah script mengubah variabel). */
    const reload = async (note?: string) => {
        const result = await fetchEnv();
        if (result.error) {
            setMessage(result.error);
            return;
        }
        setVars(result.vars);
        setDirty(false);
        setMessage(note ?? '');
    };

    const patch = (index: number, change: Partial<PostmanEnvVar>) => {
        setVars((prev) => prev.map((v, i) => (i === index ? { ...v, ...change } : v)));
        setDirty(true);
    };

    /** Variabel baru ditaruh di paling atas supaya langsung terlihat. */
    const add = () => {
        setVars((prev) => [{ key: '', value: '', secret: false, enabled: true }, ...prev]);
        setDirty(true);
    };

    const remove = (index: number) => {
        setVars((prev) => prev.filter((_, i) => i !== index));
        setDirty(true);
    };

    /** Mengembalikan pesan error, atau null bila berhasil. */
    const importText = (text: string): string | null => {
        try {
            const incoming = parseEnvImport(text);
            setVars((prev) => mergeImported(prev, incoming));
            setDirty(true);
            setMessage(`${incoming.length} variabel dibaca. Tekan "Simpan env" untuk menyimpan.`);
            return null;
        } catch (err: unknown) {
            return errorMessage(err, 'Format env tidak dikenali.');
        }
    };

    const save = async () => {
        setBusy(true);
        try {
            const variables = vars.filter((v) => v.key.trim() !== '');
            const data = await postJson<PostmanEnvResponse>('/api/postman/env', { action: 'save', variables });
            if (data.success) {
                setVars(data.variables ?? variables);
                setDirty(false);
            }
            setMessage(data.message ?? (data.success ? 'Tersimpan.' : 'Gagal menyimpan env.'));
        } catch (err: unknown) {
            setMessage(errorMessage(err, 'Gagal menyimpan env.'));
        } finally {
            setBusy(false);
        }
    };

    return { vars, ready, dirty, busy, message, patch, add, remove, importText, save, reload };
}
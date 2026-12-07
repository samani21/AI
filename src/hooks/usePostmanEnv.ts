'use client';

import { useEffect, useRef, useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import { mergeImported, parseEnvImport } from '@/lib/postmanEnvParse';
import type { PostmanEnvName, PostmanEnvResponse, PostmanEnvVar } from '@/lib/types';

const SECRET_KEY_RE = /token|password|secret|key/i;

async function fetchEnv(envName: PostmanEnvName): Promise<{ vars: PostmanEnvVar[]; error: string }> {
    try {
        const data = await postJson<PostmanEnvResponse>('/api/postman/env', { action: 'load', envName });
        return { vars: data.variables ?? [], error: data.success ? '' : (data.message ?? 'Gagal memuat env.') };
    } catch (err: unknown) {
        return { vars: [], error: errorMessage(err, 'Gagal memuat env.') };
    }
}

export function usePostmanEnv() {
    const [envName, setEnvName] = useState<PostmanEnvName>('local');
    // Env yang sedang tampil, untuk membuang hasil muat yang datang terlambat setelah env berganti.
    const envRef = useRef<PostmanEnvName>('local');
    const [vars, setVars] = useState<PostmanEnvVar[]>([]);
    const [ready, setReady] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        let cancelled = false;
        fetchEnv('local').then((result) => {
            if (cancelled) return;
            setVars(result.vars);
            if (result.error) setMessage(result.error);
            setReady(true);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    /** Muat ulang dari server (mis. setelah script atau login mengubah variabel). */
    const reload = async (note?: string, name?: PostmanEnvName) => {
        const target = name ?? envRef.current;
        const result = await fetchEnv(target);
        if (target !== envRef.current) return;
        if (result.error) {
            setMessage(result.error);
            return;
        }
        setVars(result.vars);
        setDirty(false);
        setMessage(note ?? '');
    };

    const persist = async (variables: PostmanEnvVar[]): Promise<boolean> => {
        setBusy(true);
        try {
            const cleaned = variables.filter((v) => v.key.trim() !== '');
            const data = await postJson<PostmanEnvResponse>('/api/postman/env', {
                action: 'save',
                envName,
                variables: cleaned,
            });
            if (data.success) {
                setVars(data.variables ?? cleaned);
                setDirty(false);
            }
            setMessage(data.message ?? (data.success ? 'Tersimpan.' : 'Gagal menyimpan env.'));
            return data.success;
        } catch (err: unknown) {
            setMessage(errorMessage(err, 'Gagal menyimpan env.'));
            return false;
        } finally {
            setBusy(false);
        }
    };

    const save = (): Promise<boolean> => persist(vars);

    /** Simpan dulu bila ada perubahan. false = gagal, pemanggil sebaiknya berhenti. */
    const flush = (): Promise<boolean> => (dirty ? save() : Promise.resolve(true));

    /** Pindah env. Perubahan yang belum tersimpan di env lama disimpan dulu supaya tidak hilang. */
    const switchEnv = async (next: PostmanEnvName) => {
        if (next === envRef.current) return;
        if (dirty && !(await save())) return;
        envRef.current = next;
        setEnvName(next);
        setReady(false);
        const result = await fetchEnv(next);
        if (envRef.current !== next) return;
        setVars(result.vars);
        setDirty(false);
        setMessage(result.error);
        setReady(true);
    };

    const patch = (index: number, change: Partial<PostmanEnvVar>) => {
        setVars((prev) => prev.map((v, i) => (i === index ? { ...v, ...change } : v)));
        setDirty(true);
    };

    /** Ubah nilai satu variabel menurut nama; dibuat di paling atas bila belum ada. */
    const setValue = (key: string, value: string) => {
        setVars((prev) => {
            const at = prev.findIndex((v) => v.key === key);
            if (at === -1) return [{ key, value, secret: SECRET_KEY_RE.test(key), enabled: true }, ...prev];
            return prev.map((v, i) => (i === at ? { ...v, value, enabled: true } : v));
        });
        setDirty(true);
    };

    /** Isi beberapa variabel lalu langsung simpan (dipakai modal login). */
    const setAndSave = async (changes: Record<string, string>, secretKeys: string[] = []): Promise<boolean> => {
        const secrets = new Set(secretKeys);
        const next = [...vars];
        const fresh: PostmanEnvVar[] = [];
        for (const [key, value] of Object.entries(changes)) {
            const at = next.findIndex((v) => v.key === key);
            const old = at === -1 ? undefined : next[at];
            if (old) next[at] = { ...old, value, enabled: true };
            else fresh.push({ key, value, secret: secrets.has(key) || SECRET_KEY_RE.test(key), enabled: true });
        }
        return persist([...fresh, ...next]);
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

    return {
        envName,
        vars,
        ready,
        dirty,
        busy,
        message,
        patch,
        setValue,
        setAndSave,
        add,
        remove,
        importText,
        save,
        flush,
        reload,
        switchEnv,
    };
}

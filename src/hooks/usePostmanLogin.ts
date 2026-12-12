'use client';

import { useEffect, useRef, useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import type { PostmanEnvName, PostmanLoginConfig, PostmanLoginNeed, PostmanLoginResponse } from '@/lib/types';

export type LoginBusy = 'login' | 'sample' | 'save' | null;

interface Options {
    envName: PostmanEnvName;
    /** Simpan env yang belum tersimpan lebih dulu. false = gagal, aksi dibatalkan. */
    prepare: () => Promise<boolean>;
    /** Isi variabel env lalu simpan (dipakai modal). */
    saveVars: (changes: Record<string, string>, secretKeys: string[]) => Promise<boolean>;
    /** Dipanggil setelah login menulis token ke env, supaya tampilan env dimuat ulang. */
    onApplied: (note: string) => void;
}

const URL_LOGIN = '/api/postman/login';

export function usePostmanLogin({ envName, prepare, saveVars, onApplied }: Options) {
    const [config, setConfig] = useState<PostmanLoginConfig | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState<LoginBusy>(null);
    // Nama akun yang sedang login ('' = akun bawaan), supaya hanya tombolnya yang berputar.
    const [busyAccount, setBusyAccount] = useState('');
    const [message, setMessage] = useState('');
    const [failed, setFailed] = useState(false);
    const [needs, setNeeds] = useState<PostmanLoginNeed[]>([]);
    // Aksi yang diulang setelah modal isian disimpan (login atau ambil contoh respons).
    const retry = useRef<(() => Promise<void>) | null>(null);

    useEffect(() => {
        let cancelled = false;
        postJson<PostmanLoginResponse>(URL_LOGIN, { action: 'config' })
            .then((data) => {
                if (cancelled) return;
                setConfig(data.config ?? null);
                setLoaded(true);
            })
            .catch(() => {
                if (!cancelled) setLoaded(true);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const report = (text: string, isFailure: boolean) => {
        setMessage(text);
        setFailed(isFailure);
    };

    /** Satu panggilan ke server. null bila gagal total atau perlu isian dulu (modal dibuka). */
    const attempt = async (
        kind: 'login' | 'sample',
        payload: Record<string, unknown>,
    ): Promise<PostmanLoginResponse | null> => {
        setBusy(kind);
        try {
            const data = await postJson<PostmanLoginResponse>(URL_LOGIN, { action: 'run', envName, ...payload });
            if (!data.success) {
                report(data.message ?? 'Login gagal.', true);
                return null;
            }
            if (data.needs && data.needs.length > 0) {
                setNeeds(data.needs);
                return null;
            }
            return data;
        } catch (err: unknown) {
            report(errorMessage(err, 'Login gagal.'), true);
            return null;
        } finally {
            setBusy(null);
        }
    };

    /** `account` = nama akun yang dipilih; tanpa nama dipakai akun bawaan (pertama). */
    const login = async (account?: string) => {
        const execute = async () => {
            setBusyAccount(account ?? '');
            const data = await attempt('login', account === undefined ? {} : { account });
            if (!data) return;
            report(data.message ?? '', data.loggedIn !== true);
            if (data.loggedIn) onApplied(data.message ?? 'Login berhasil.');
        };
        if (!(await prepare())) {
            report('Env belum bisa disimpan, login dibatalkan.', true);
            return;
        }
        retry.current = execute;
        await execute();
    };

    /** Jalankan login dengan pengaturan yang sedang diedit hanya untuk mengambil contoh respons. */
    const fetchSample = async (draft: PostmanLoginConfig, onBody: (body: string) => void) => {
        const execute = async () => {
            const data = await attempt('sample', { dryRun: true, config: draft });
            if (!data) return;
            if (data.responseBody !== undefined) onBody(data.responseBody);
            const status = data.status ?? 0;
            report(data.message ?? '', data.responseBody === undefined || status < 200 || status >= 300);
        };
        if (!(await prepare())) {
            report('Env belum bisa disimpan, pengambilan contoh dibatalkan.', true);
            return;
        }
        retry.current = execute;
        await execute();
    };

    const submitNeeds = async (values: Record<string, string>, secretKeys: string[]) => {
        if (!(await saveVars(values, secretKeys))) {
            report('Gagal menyimpan isian ke env.', true);
            return;
        }
        setNeeds([]);
        const again = retry.current;
        if (again) await again();
    };

    const cancelNeeds = () => {
        setNeeds([]);
        retry.current = null;
    };

    /** Mengembalikan pesan error, atau null bila berhasil. */
    const saveConfig = async (draft: PostmanLoginConfig): Promise<string | null> => {
        setBusy('save');
        try {
            const data = await postJson<PostmanLoginResponse>(URL_LOGIN, { action: 'save-config', config: draft });
            if (!data.success || !data.config) return data.message ?? 'Gagal menyimpan pengaturan login.';
            setConfig(data.config);
            report('Pengaturan login tersimpan.', false);
            return null;
        } catch (err: unknown) {
            return errorMessage(err, 'Gagal menyimpan pengaturan login.');
        } finally {
            setBusy(null);
        }
    };

    return {
        config,
        loaded,
        busy,
        busyAccount,
        message,
        failed,
        needs,
        login,
        fetchSample,
        saveConfig,
        submitNeeds,
        cancelNeeds,
    };
}

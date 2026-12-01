'use client';

import { useEffect, useState } from 'react';
import { getJson, postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import type {
    PromptState,
    PromptStateResponse,
    PromptTarget,
    PromptUpdateResponse,
} from '@/lib/promptTypes';

export interface Notice {
    variant: 'success' | 'error';
    message: string;
}

export type CopyKind = PromptTarget | 'ALL';

interface PromptChangeResponse extends PromptStateResponse {
    backupFile?: string | null;
    target?: string;
    replaced?: boolean;
}

const SEPARATOR = `\n\n${'='.repeat(40)}\n\n`;

export function usePromptManager() {
    const [state, setState] = useState<PromptState | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const [notice, setNotice] = useState<Notice | null>(null);
    const [importText, setImportText] = useState('');
    const [updateText, setUpdateTextRaw] = useState('');
    const [preview, setPreview] = useState<PromptUpdateResponse | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const data = await getJson<PromptStateResponse>('/api/prompt');
                if (cancelled) return;
                if (data.success && data.state) setState(data.state);
                else setNotice({ variant: 'error', message: data.message ?? 'Gagal memuat prompt.' });
            } catch (err) {
                if (!cancelled) setNotice({ variant: 'error', message: errorMessage(err, 'Gagal memuat prompt.') });
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const withBusy = async (key: string, task: () => Promise<void>) => {
        setBusy(key);
        setNotice(null);
        try {
            await task();
        } catch (err) {
            setNotice({ variant: 'error', message: errorMessage(err, 'Terjadi kesalahan tak terduga') });
        } finally {
            setBusy(null);
        }
    };

    /** Hasil periksa jadi basi bila teks berubah. */
    const setUpdateText = (value: string) => {
        setUpdateTextRaw(value);
        setPreview(null);
    };

    const importDocs = () =>
        withBusy('IMPORT', async () => {
            const data = await postJson<PromptChangeResponse>('/api/prompt/import', { text: importText });
            if (!data.success || !data.state) {
                setNotice({ variant: 'error', message: data.message ?? 'Impor gagal.' });
                return;
            }
            setState(data.state);
            setImportText('');
            const name = data.target ?? 'prompt';
            setNotice({
                variant: 'success',
                message: data.replaced
                    ? `Prompt ${name} diperbarui.${data.backupFile ? ` Cadangan: ${data.backupFile}` : ''}`
                    : `Prompt ${name} dibuat.`,
            });
        });

    const deleteTarget = (target: PromptTarget) =>
        withBusy(`DELETE:${target}`, async () => {
            const data = await postJson<PromptChangeResponse>('/api/prompt/delete', { target });
            if (!data.success || !data.state) {
                setNotice({ variant: 'error', message: data.message ?? 'Gagal menghapus prompt.' });
                return;
            }
            setState(data.state);
            setPreview(null);
            setNotice({
                variant: 'success',
                message: `Prompt ${target} dihapus.${data.backupFile ? ` Cadangan: ${data.backupFile}` : ''}`,
            });
        });

    const runUpdate = (apply: boolean) =>
        withBusy(apply ? 'APPLY' : 'CHECK', async () => {
            const data = await postJson<PromptUpdateResponse>('/api/prompt/update', { text: updateText, apply });
            if (!data.success) {
                setPreview(data.results ? data : null);
                setNotice({ variant: 'error', message: data.message ?? 'Gagal memproses.' });
                return;
            }
            setPreview(data);
            if (apply && data.state) {
                setState(data.state);
                setUpdateTextRaw('');
                setNotice({
                    variant: 'success',
                    message: `${data.appliedCount ?? 0} operasi diterapkan.${data.backupFile ? ` Cadangan: ${data.backupFile}` : ''}`,
                });
            }
        });

    const copyText = async (text: string, label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setNotice({ variant: 'success', message: `${label} disalin.` });
        } catch (err) {
            setNotice({ variant: 'error', message: errorMessage(err, 'Gagal menyalin ke clipboard.') });
        }
    };

    const copyPrompt = (kind: CopyKind) => {
        if (!state) return;
        if (kind !== 'ALL') return copyText(state.docs[kind] ?? '', `Prompt ${kind}`);

        const parts = state.targets
            .map((t) => ({ label: t, text: state.docs[t] ?? '' }))
            .filter((p) => p.text.trim() !== '');
        return copyText(
            parts.map((p) => p.text).join(SEPARATOR),
            `Prompt ${parts.map((p) => p.label).join(', ')}`,
        );
    };

    return {
        state,
        loading,
        busy,
        notice,
        importText,
        updateText,
        preview,
        setImportText,
        setUpdateText,
        importDocs,
        deleteTarget,
        checkUpdate: () => runUpdate(false),
        applyUpdate: () => runUpdate(true),
        copyPrompt,
        copyText,
    };
}

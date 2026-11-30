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

const SEPARATOR = `\n\n${'='.repeat(40)}\n\n`;

export function usePromptManager() {
    const [state, setState] = useState<PromptState | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const [notice, setNotice] = useState<Notice | null>(null);
    const [importFe, setImportFe] = useState('');
    const [importBe, setImportBe] = useState('');
    const [importCanvas, setImportCanvas] = useState('');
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
            const data = await postJson<PromptStateResponse & { backupFile?: string | null }>('/api/prompt/import', {
                fe: importFe,
                be: importBe,
                canvas: importCanvas,
            });
            if (!data.success || !data.state) {
                setNotice({ variant: 'error', message: data.message ?? 'Impor gagal.' });
                return;
            }
            setState(data.state);
            setImportFe('');
            setImportBe('');
            setImportCanvas('');
            setNotice({
                variant: 'success',
                message: data.backupFile
                    ? `PROMPPANEL.md diperbarui. Cadangan: ${data.backupFile}`
                    : 'PROMPPANEL.md dibuat.',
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
        if (kind === 'FE') return copyText(state.fe, 'Prompt FE');
        if (kind === 'BE') return copyText(state.be, 'Prompt BE');
        if (kind === 'CANVAS') return copyText(state.canvas, 'Prompt CANVAS');

        const parts: { label: string; text: string }[] = [
            { label: 'FE', text: state.fe },
            { label: 'BE', text: state.be },
            { label: 'CANVAS', text: state.canvas },
        ].filter((p) => p.text.trim() !== '');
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
        importFe,
        importBe,
        importCanvas,
        updateText,
        preview,
        setImportFe,
        setImportBe,
        setImportCanvas,
        setUpdateText,
        importDocs,
        checkUpdate: () => runUpdate(false),
        applyUpdate: () => runUpdate(true),
        copyPrompt,
        copyText,
    };
}
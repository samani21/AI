'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import { readPostmanPath, subscribePostmanPath } from '@/lib/postmanStorage';
import type {
    ApiResponse,
    PostmanField,
    PostmanFieldKind,
    PostmanLoadResponse,
    PostmanOverride,
    PostmanRequestInfo,
    PostmanSummary,
    PostmanUploadResponse,
    RunnerResponse,
} from '@/lib/types';

interface Draft {
    fields: PostmanField[];
    raw: string;
}
interface Loaded {
    stamp: string;
    requests: PostmanRequestInfo[];
    error?: string;
}

const serverSnapshot = (): string | null => null;

const emptyField = (kind: PostmanFieldKind): PostmanField => ({
    key: '',
    kind,
    value: '',
    filePath: '',
    fileName: '',
    enabled: true,
    needsUpload: kind === 'file',
});

function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

export function usePostmanEditor() {
    const postmanPath = useSyncExternalStore(subscribePostmanPath, readPostmanPath, serverSnapshot);
    const [reloadKey, setReloadKey] = useState(0);
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [log, setLog] = useState('');
    const [summary, setSummary] = useState<PostmanSummary | null>(null);
    const [includeSecrets, setIncludeSecrets] = useState(false);

    const stamp = postmanPath ? `${postmanPath}#${reloadKey}` : null;

    useEffect(() => {
        if (!postmanPath || !stamp) return undefined;
        let cancelled = false;
        postJson<PostmanLoadResponse>('/api/postman/load', { postmanRelPath: postmanPath })
            .then((data) => {
                if (cancelled) return;
                setLoaded({ stamp, requests: data.requests ?? [], error: data.success ? undefined : data.message });
            })
            .catch((err: unknown) => {
                if (!cancelled) setLoaded({ stamp, requests: [], error: errorMessage(err, 'Gagal memuat koleksi') });
            });
        return () => {
            cancelled = true;
        };
    }, [postmanPath, stamp]);

    const current = loaded && loaded.stamp === stamp ? loaded : null;
    const requests = current?.requests ?? [];
    const loading = stamp !== null && current === null;

    const draftOf = (req: PostmanRequestInfo): Draft => drafts[req.key] ?? { fields: req.fields, raw: req.raw };

    const updateDraft = (req: PostmanRequestInfo, updater: (d: Draft) => Draft) =>
        setDrafts((prev) => ({ ...prev, [req.key]: updater(prev[req.key] ?? { fields: req.fields, raw: req.raw }) }));

    const setRaw = (req: PostmanRequestInfo, raw: string) => updateDraft(req, (d) => ({ ...d, raw }));

    const patchField = (req: PostmanRequestInfo, index: number, patch: Partial<PostmanField>) =>
        updateDraft(req, (d) => ({ ...d, fields: d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)) }));

    const addField = (req: PostmanRequestInfo, kind: PostmanFieldKind) =>
        updateDraft(req, (d) => ({ ...d, fields: [...d.fields, emptyField(kind)] }));

    const removeField = (req: PostmanRequestInfo, index: number) =>
        updateDraft(req, (d) => ({ ...d, fields: d.fields.filter((_, i) => i !== index) }));

    const resetDraft = (req: PostmanRequestInfo) =>
        setDrafts((prev) => {
            const next = { ...prev };
            delete next[req.key];
            return next;
        });

    const overrides = useMemo<PostmanOverride[]>(
        () =>
            requests
                .filter((r) => drafts[r.key])
                .map((r) => ({ key: r.key, mode: r.mode, fields: drafts[r.key].fields, raw: drafts[r.key].raw })),
        [requests, drafts],
    );

    const withBusy = async (key: string, task: () => Promise<void>) => {
        setBusyAction(key);
        try {
            await task();
        } catch (err) {
            setLog(`[ERROR ${key}]\n${errorMessage(err, 'Terjadi kesalahan tak terduga')}`);
        } finally {
            setBusyAction(null);
        }
    };

    const reload = () => {
        setDrafts({});
        setReloadKey((n) => n + 1);
    };

    const uploadFile = (req: PostmanRequestInfo, index: number, file: File) =>
        withBusy(`UPLOAD_${req.key}_${index}`, async () => {
            const form = new FormData();
            form.append('file', file);
            const res = await fetch('/api/postman/upload', { method: 'POST', body: form });
            const data = (await res.json()) as PostmanUploadResponse;
            if (!data.success || !data.filePath) {
                setLog(`[ERROR UPLOAD]\n${data.message}`);
                return;
            }
            patchField(req, index, { filePath: data.filePath, fileName: data.fileName ?? file.name, needsUpload: false });
        });

    const run = () =>
        withBusy('RUN', async () => {
            if (!postmanPath) return;
            setSummary(null);
            setLog('Menjalankan Newman...\n');
            const data = await postJson<RunnerResponse>('/api/postman/run', { postmanRelPath: postmanPath, overrides });
            if (!data.postman) {
                setLog(`[ERROR NEWMAN]\n${data.message || data.log || 'Gagal menjalankan Newman.'}`);
                return;
            }
            setSummary(data.postman);
            const passed = data.postman.totalAssertions - data.postman.failedAssertions;
            setLog(`Postman selesai: ${passed}/${data.postman.totalAssertions} assertion lulus.`);
        });

    const save = () =>
        withBusy('SAVE', async () => {
            if (!postmanPath) return;
            const data = await postJson<ApiResponse>('/api/postman/save', { postmanRelPath: postmanPath, overrides });
            setLog(data.success ? (data.message ?? 'Tersimpan.') : `[ERROR SIMPAN]\n${data.message}`);
            if (data.success) reload();
        });

    const exportFile = (kind: 'collection' | 'environment') =>
        withBusy(`EXPORT_${kind}`, async () => {
            if (!postmanPath) return;
            const res = await fetch('/api/postman/export', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ postmanRelPath: postmanPath, overrides, kind, includeSecrets }),
            });
            if (!res.ok) {
                const data = (await res.json()) as ApiResponse;
                setLog(`[ERROR EKSPOR]\n${data.message}`);
                return;
            }
            const filename =
                kind === 'collection'
                    ? (postmanPath.split('/').pop() ?? 'collection.postman_collection.json')
                    : 'media-pixel.postman_environment.json';
            saveBlob(await res.blob(), filename);
            setLog(`Terunduh: ${filename}`);
        });

    return {
        postmanPath,
        requests,
        loading,
        loadError: current?.error,
        busyAction,
        log,
        summary,
        includeSecrets,
        editedCount: overrides.length,
        isEdited: (req: PostmanRequestInfo) => Boolean(drafts[req.key]),
        draftOf,
        setIncludeSecrets,
        setRaw,
        patchField,
        addField,
        removeField,
        resetDraft,
        uploadFile,
        reload,
        run,
        save,
        exportFile,
    };
}
'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import { readPostmanPath, savePostmanPath, subscribePostmanPath } from '@/lib/postmanStorage';
import type {
    ApiResponse,
    PostmanCollectionsResponse,
    PostmanEnvName,
    PostmanField,
    PostmanFieldKind,
    PostmanFolderInfo,
    PostmanHeader,
    PostmanLoadResponse,
    PostmanOverride,
    PostmanRequestInfo,
    PostmanRunResponse,
    PostmanStep,
    PostmanSummary,
    PostmanUploadResponse,
} from '@/lib/types';

interface Draft {
    fields: PostmanField[];
    raw: string;
    /** URL endpoint (termasuk {{variabel}}); sama dengan URL di collection bila belum diubah. */
    url: string;
    /** Header request; sama dengan header di collection bila belum diubah. */
    headers: PostmanHeader[];
    /** Method request; sama dengan method di collection bila belum diubah. */
    method: string;
}
interface Loaded {
    stamp: string;
    requests: PostmanRequestInfo[];
    folders: PostmanFolderInfo[];
    error?: string;
}
/** Data per collection: otomatis kosong saat path collection berganti. */
interface Box<T> {
    path: string | null;
    map: Record<string, T>;
}
interface EditorOptions {
    /** Env yang dipakai saat Play (bawaan: local). */
    envName?: PostmanEnvName;
    /** Dipanggil saat script mengubah variabel dan env di server ikut diperbarui. */
    onEnvChanged?: (note: string, envName: PostmanEnvName) => void;
}
/** Isian request baru yang ditulis ke folder di collection. */
interface NewRequest {
    folderKey: string;
    name: string;
    method: string;
    url: string;
    raw: string;
    headers: PostmanHeader[];
}
/** Isian folder baru; parentKey kosong = akar collection. */
interface NewFolder {
    parentKey: string;
    name: string;
}
interface AddRequestResponse extends PostmanCollectionsResponse {
    requestKey?: string;
}
interface AddFolderResponse extends PostmanCollectionsResponse {
    folderKey?: string;
}

const EMPTY_DRAFTS: Record<string, Draft> = {};
const EMPTY_STEPS: Record<string, PostmanStep> = {};
const EMPTY_REQUESTS: PostmanRequestInfo[] = [];
const EMPTY_FOLDERS: PostmanFolderInfo[] = [];

const serverSnapshot = (): string | null => null;

const baseDraft = (req: PostmanRequestInfo): Draft => ({
    fields: req.fields,
    raw: req.raw,
    url: req.url,
    headers: req.headers,
    method: req.method,
});

const emptyField = (kind: PostmanFieldKind): PostmanField => ({
    key: '',
    kind,
    value: '',
    filePath: '',
    fileName: '',
    enabled: true,
    needsUpload: kind === 'file',
});

const emptyHeader = (): PostmanHeader => ({ key: '', value: '', enabled: true });

function readBox<T>(box: Box<T>, path: string | null, empty: Record<string, T>): Record<string, T> {
    return box.path === path ? box.map : empty;
}

function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

/** Satu baris ringkasan: hitungan assertion, lalu hitungan request bila ada. */
function describeResult(label: string, summary: PostmanSummary): string {
    const passed = summary.totalAssertions - summary.failedAssertions;
    const requestPart =
        summary.totalRequests === undefined
            ? ''
            : `, ${summary.totalRequests - (summary.failedRequests ?? 0)}/${summary.totalRequests} request berhasil`;
    return `${label}: ${passed}/${summary.totalAssertions} assertion lulus${requestPart}.`;
}

/** `tabId` = id tab project aktif; path koleksi disimpan terpisah untuk tiap tab. */
export function usePostmanEditor(tabId: string, { envName = 'local', onEnvChanged }: EditorOptions = {}) {
    const postmanPath = useSyncExternalStore(
        subscribePostmanPath,
        () => readPostmanPath(tabId),
        serverSnapshot,
    );
    const [reloadKey, setReloadKey] = useState(0);
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    const [draftBox, setDraftBox] = useState<Box<Draft>>({ path: null, map: EMPTY_DRAFTS });
    const [stepBox, setStepBox] = useState<Box<PostmanStep>>({ path: null, map: EMPTY_STEPS });
    const [collections, setCollections] = useState<string[]>([]);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [log, setLog] = useState('');
    const [summary, setSummary] = useState<PostmanSummary | null>(null);
    const [includeSecrets, setIncludeSecrets] = useState(false);
    const [persistVars, setPersistVars] = useState(true);

    const drafts = readBox(draftBox, postmanPath, EMPTY_DRAFTS);
    const steps = readBox(stepBox, postmanPath, EMPTY_STEPS);

    const stamp = postmanPath ? `${postmanPath}#${reloadKey}` : null;

    useEffect(() => {
        if (!postmanPath || !stamp) return undefined;
        let cancelled = false;
        postJson<PostmanLoadResponse>('/api/postman/load', { postmanRelPath: postmanPath })
            .then((data) => {
                if (cancelled) return;
                setLoaded({
                    stamp,
                    requests: data.requests ?? [],
                    folders: data.folders ?? [],
                    error: data.success ? undefined : data.message,
                });
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setLoaded({ stamp, requests: [], folders: [], error: errorMessage(err, 'Gagal memuat koleksi') });
                }
            });
        return () => {
            cancelled = true;
        };
    }, [postmanPath, stamp]);

    useEffect(() => {
        let cancelled = false;
        postJson<PostmanCollectionsResponse>('/api/postman/collections', { action: 'list' })
            .then((data) => {
                if (!cancelled && data.success) setCollections(data.collections ?? []);
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [tabId]);

    const current = loaded && loaded.stamp === stamp ? loaded : null;
    // Muat ulang file yang sama: daftar lama tetap tampil sampai yang baru datang (endpoint terpilih tidak berkedip).
    const sameFile = loaded !== null && postmanPath !== null && loaded.stamp.startsWith(`${postmanPath}#`);
    const shown = current ?? (sameFile ? loaded : null);
    const requests = shown?.requests ?? EMPTY_REQUESTS;
    const folders = shown?.folders ?? EMPTY_FOLDERS;
    const loading = stamp !== null && current === null;

    const draftOf = (req: PostmanRequestInfo): Draft => drafts[req.key] ?? baseDraft(req);

    const updateDraft = (req: PostmanRequestInfo, updater: (d: Draft) => Draft) =>
        setDraftBox((prev) => {
            const map = prev.path === postmanPath ? prev.map : EMPTY_DRAFTS;
            return {
                path: postmanPath,
                map: { ...map, [req.key]: updater(map[req.key] ?? baseDraft(req)) },
            };
        });

    const setRaw = (req: PostmanRequestInfo, raw: string) => updateDraft(req, (d) => ({ ...d, raw }));

    const setUrl = (req: PostmanRequestInfo, url: string) => updateDraft(req, (d) => ({ ...d, url }));

    const setMethod = (req: PostmanRequestInfo, method: string) => updateDraft(req, (d) => ({ ...d, method }));

    const patchField = (req: PostmanRequestInfo, index: number, patch: Partial<PostmanField>) =>
        updateDraft(req, (d) => ({ ...d, fields: d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)) }));

    const addField = (req: PostmanRequestInfo, kind: PostmanFieldKind) =>
        updateDraft(req, (d) => ({ ...d, fields: [...d.fields, emptyField(kind)] }));

    const removeField = (req: PostmanRequestInfo, index: number) =>
        updateDraft(req, (d) => ({ ...d, fields: d.fields.filter((_, i) => i !== index) }));

    const patchHeader = (req: PostmanRequestInfo, index: number, patch: Partial<PostmanHeader>) =>
        updateDraft(req, (d) => ({ ...d, headers: d.headers.map((h, i) => (i === index ? { ...h, ...patch } : h)) }));

    const addHeader = (req: PostmanRequestInfo, header?: PostmanHeader) =>
        updateDraft(req, (d) => ({ ...d, headers: [...d.headers, header ?? emptyHeader()] }));

    const removeHeader = (req: PostmanRequestInfo, index: number) =>
        updateDraft(req, (d) => ({ ...d, headers: d.headers.filter((_, i) => i !== index) }));

    const dropDraft = (key: string) =>
        setDraftBox((prev) => {
            const map = { ...(prev.path === postmanPath ? prev.map : EMPTY_DRAFTS) };
            delete map[key];
            return { path: postmanPath, map };
        });

    const resetDraft = (req: PostmanRequestInfo) => dropDraft(req.key);

    /** URL, header, dan method hanya dikirim bila berbeda dari collection, supaya yang tidak diubah tidak ikut ditulis ulang. */
    const overrides = useMemo<PostmanOverride[]>(
        () =>
            requests.flatMap((r): PostmanOverride[] => {
                const d = drafts[r.key];
                if (!d) return [];
                const headersChanged = JSON.stringify(d.headers) !== JSON.stringify(r.headers);
                return [
                    {
                        key: r.key,
                        mode: r.mode,
                        fields: d.fields,
                        raw: d.raw,
                        ...(d.url !== r.url ? { url: d.url } : {}),
                        ...(headersChanged ? { headers: d.headers } : {}),
                        ...(d.method !== r.method ? { method: d.method } : {}),
                    },
                ];
            }),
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
        setDraftBox({ path: postmanPath, map: EMPTY_DRAFTS });
        setReloadKey((n) => n + 1);
    };

    /** Buka collection di tab project ini (path disimpan untuk tab ini saja). */
    const openPath = (relPath: string) => savePostmanPath(tabId, relPath);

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

    /** targetKey kosong = seluruh collection. Hasil per request disimpan di `steps`. */
    const play = (targetKey: string | undefined, label: string) =>
        withBusy(`PLAY_${targetKey ?? 'ALL'}`, async () => {
            if (!postmanPath) return;
            const envLabel = envName === 'production' ? 'Production' : 'Local';
            setSummary(null);
            setLog(`Menjalankan ${label} (env ${envLabel})...\n`);

            const data = await postJson<PostmanRunResponse>('/api/postman/run', {
                postmanRelPath: postmanPath,
                overrides,
                targetKey,
                persistVars,
                envName,
            });
            if (!data.play) {
                setLog(`[ERROR NEWMAN]\n${data.message || 'Gagal menjalankan Newman.'}`);
                return;
            }

            const result = data.play;
            const fresh = Object.fromEntries(result.steps.filter((s) => s.key !== '').map((s) => [s.key, s]));
            setStepBox((prev) => ({
                path: postmanPath,
                map: { ...(prev.path === postmanPath ? prev.map : EMPTY_STEPS), ...fresh },
            }));
            setSummary(result.summary);

            const lines = [describeResult(`${label} (env ${envLabel})`, result.summary)];
            if (result.changedVars.length > 0) {
                const note = `Env diperbarui oleh script: ${result.changedVars.join(', ')}.`;
                lines.push(note);
                onEnvChanged?.(note, envName);
            }
            setLog(lines.join('\n'));
        });

    /** Simpan semua endpoint yang diubah ke collection. */
    const save = () =>
        withBusy('SAVE', async () => {
            if (!postmanPath) return;
            const data = await postJson<ApiResponse>('/api/postman/save', { postmanRelPath: postmanPath, overrides });
            setLog(data.success ? (data.message ?? 'Tersimpan.') : `[ERROR SIMPAN]\n${data.message}`);
            if (data.success) reload();
        });

    /** Simpan satu endpoint saja; perubahan endpoint lain tetap utuh sebagai draf. */
    const saveRequest = (req: PostmanRequestInfo) =>
        withBusy(`SAVE_${req.key}`, async () => {
            if (!postmanPath) return;
            const only = overrides.filter((o) => o.key === req.key);
            if (only.length === 0) return;
            const data = await postJson<ApiResponse>('/api/postman/save', { postmanRelPath: postmanPath, overrides: only });
            setLog(data.success ? (data.message ?? 'Tersimpan.') : `[ERROR SIMPAN]\n${data.message}`);
            if (!data.success) return;
            dropDraft(req.key);
            setReloadKey((n) => n + 1);
        });

    /**
     * Tulis request baru di akhir folder collection. Key request yang sudah ada tidak bergeser,
     * jadi draf endpoint lain dibiarkan. Mengembalikan pesan error atau key request baru.
     */
    const addRequest = async (input: NewRequest): Promise<{ error: string | null; key: string | null }> => {
        if (!postmanPath) return { error: 'Belum ada collection yang dibuka.', key: null };
        try {
            const data = await postJson<AddRequestResponse>('/api/postman/collections', {
                action: 'add-request',
                postmanRelPath: postmanPath,
                ...input,
            });
            if (!data.success || !data.requestKey) {
                return { error: data.message ?? 'Gagal menambah request.', key: null };
            }
            setReloadKey((n) => n + 1);
            setLog(data.message ?? 'Request ditambahkan.');
            return { error: null, key: data.requestKey };
        } catch (err: unknown) {
            return { error: errorMessage(err, 'Gagal menambah request.'), key: null };
        }
    };

    /**
     * Tulis folder kosong di akhir daftar induknya (parentKey kosong = akar collection).
     * Key yang sudah ada tidak bergeser, jadi draf dibiarkan. Mengembalikan pesan error, atau null bila berhasil.
     */
    const addFolder = async (input: NewFolder): Promise<string | null> => {
        if (!postmanPath) return 'Belum ada collection yang dibuka.';
        try {
            const data = await postJson<AddFolderResponse>('/api/postman/collections', {
                action: 'add-folder',
                postmanRelPath: postmanPath,
                folderKey: input.parentKey,
                name: input.name,
            });
            if (!data.success) return data.message ?? 'Gagal menambah folder.';
            setReloadKey((n) => n + 1);
            setLog(data.message ?? 'Folder ditambahkan.');
            return null;
        } catch (err: unknown) {
            return errorMessage(err, 'Gagal menambah folder.');
        }
    };

    /**
     * Hapus satu request dari collection. Key request lain di folder yang sama bergeser, jadi semua
     * draf dan hasil Play collection ini dibuang supaya tidak menempel ke request yang salah.
     * Mengembalikan pesan error, atau null bila berhasil.
     */
    const deleteRequest = async (key: string): Promise<string | null> => {
        if (!postmanPath) return 'Belum ada collection yang dibuka.';
        setBusyAction(`DELETE_${key}`);
        try {
            const data = await postJson<PostmanCollectionsResponse>('/api/postman/collections', {
                action: 'delete-request',
                postmanRelPath: postmanPath,
                requestKey: key,
            });
            if (!data.success) return data.message ?? 'Gagal menghapus request.';
            setDraftBox({ path: postmanPath, map: EMPTY_DRAFTS });
            setStepBox({ path: postmanPath, map: EMPTY_STEPS });
            setSummary(null);
            setReloadKey((n) => n + 1);
            setLog(data.message ?? 'Request dihapus.');
            return null;
        } catch (err: unknown) {
            return errorMessage(err, 'Gagal menghapus request.');
        } finally {
            setBusyAction(null);
        }
    };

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

    /** Mengembalikan pesan error, atau null bila berhasil (collection langsung dibuka). */
    const importCollection = async (text: string, fileName: string, overwrite: boolean): Promise<string | null> => {
        try {
            const data = await postJson<PostmanCollectionsResponse>('/api/postman/collections', {
                action: 'import',
                text,
                fileName,
                overwrite,
            });
            if (!data.success || !data.filePath) return data.message ?? 'Gagal mengimpor collection.';
            setCollections(data.collections ?? []);
            openPath(data.filePath);
            setLog(data.message ?? 'Collection diimpor.');
            return null;
        } catch (err: unknown) {
            return errorMessage(err, 'Gagal mengimpor collection.');
        }
    };

    return {
        postmanPath,
        requests,
        folders,
        collections,
        loading,
        loadError: current?.error,
        busyAction,
        log,
        summary,
        includeSecrets,
        persistVars,
        editedCount: overrides.length,
        isEdited: (req: PostmanRequestInfo) => Boolean(drafts[req.key]),
        stepOf: (req: PostmanRequestInfo): PostmanStep | undefined => steps[req.key],
        draftOf,
        setIncludeSecrets,
        setPersistVars,
        setRaw,
        setUrl,
        setMethod,
        patchField,
        addField,
        removeField,
        patchHeader,
        addHeader,
        removeHeader,
        resetDraft,
        uploadFile,
        reload,
        openPath,
        play,
        save,
        saveRequest,
        addRequest,
        addFolder,
        deleteRequest,
        exportFile,
        importCollection,
    };
}

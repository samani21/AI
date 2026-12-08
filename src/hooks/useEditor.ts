'use client';

import { useEffect, useState } from 'react';
import { postJson } from '@/lib/client';
import { EDITOR_STORAGE_KEY, type EditorNode, type EditorResponse } from '@/lib/editorTypes';

const NETWORK_ERROR = 'Gagal menghubungi server.';

interface TreeState {
    repoId: string;
    nodes: EditorNode[];
    truncated: boolean;
    error: string;
}

export interface OpenFile {
    repoId: string;
    path: string;
    /** Isi di editor (baris baru selalu \n). */
    content: string;
    /** Isi terakhir yang tersimpan di disk. */
    saved: string;
    mtimeMs: number;
}

export interface SaveResult {
    ok: boolean;
    conflict: boolean;
    message: string;
}

function readStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    try {
        return sessionStorage.getItem(EDITOR_STORAGE_KEY);
    } catch {
        return null;
    }
}

function storeToken(token: string | null): void {
    try {
        if (token) sessionStorage.setItem(EDITOR_STORAGE_KEY, token);
        else sessionStorage.removeItem(EDITOR_STORAGE_KEY);
    } catch {
        // Penyimpanan ditolak browser: sesi editor berlaku sampai halaman dimuat ulang.
    }
}

const toLf = (text: string): string => text.replace(/\r\n?/g, '\n');

/** State halaman Editor untuk satu tab project: sesi editor, tree, dan berkas yang sedang dibuka. */
export function useEditor(tabId: string, initialRepoId: string) {
    const [token, setToken] = useState<string | null>(readStoredToken);
    const [repoId, setRepoId] = useState(initialRepoId);
    const [tree, setTree] = useState<TreeState | null>(null);
    const [reload, setReload] = useState(0);
    const [file, setFile] = useState<OpenFile | null>(null);
    const [fileError, setFileError] = useState('');
    const [opening, setOpening] = useState('');
    const [saving, setSaving] = useState(false);
    const [loggingIn, setLoggingIn] = useState(false);

    const dirty = file !== null && file.content !== file.saved;
    const currentTree = tree !== null && tree.repoId === repoId ? tree : null;
    const treeLoading = token !== null && repoId !== '' && currentTree === null;

    const lock = (): void => {
        storeToken(null);
        setToken(null);
        setTree(null);
        setFile(null);
        setFileError('');
    };

    const call = async (body: Record<string, unknown>): Promise<EditorResponse> => {
        try {
            const res = await postJson<EditorResponse>('/api/editor', { ...body, tabId, editorToken: token ?? '' });
            if (res.editorLocked) lock();
            return res;
        } catch {
            return { success: false, message: NETWORK_ERROR };
        }
    };

    useEffect(() => {
        if (!token || !repoId) return;
        let cancelled = false;
        postJson<EditorResponse>('/api/editor', { action: 'tree', tabId, repoId, editorToken: token })
            .then((res) => {
                if (cancelled) return;
                if (res.editorLocked) {
                    storeToken(null);
                    setToken(null);
                    setTree(null);
                    setFile(null);
                    return;
                }
                setTree({
                    repoId,
                    nodes: res.success ? (res.tree ?? []) : [],
                    truncated: res.truncated === true,
                    error: res.success ? '' : (res.message ?? 'Gagal memuat daftar berkas.'),
                });
            })
            .catch(() => {
                if (!cancelled) setTree({ repoId, nodes: [], truncated: false, error: NETWORK_ERROR });
            });
        return () => {
            cancelled = true;
        };
    }, [token, repoId, reload, tabId]);

    /** Mengembalikan pesan error, atau '' bila berhasil. */
    const login = async (username: string, password: string): Promise<string> => {
        setLoggingIn(true);
        try {
            const res = await postJson<EditorResponse>('/api/editor', { action: 'login', username, password });
            if (!res.success || !res.token) return res.message ?? 'Login editor gagal.';
            storeToken(res.token);
            setTree(null);
            setToken(res.token);
            return '';
        } catch {
            return NETWORK_ERROR;
        } finally {
            setLoggingIn(false);
        }
    };

    const confirmDiscard = (): boolean =>
        !dirty || window.confirm(`Perubahan di ${file?.path ?? 'berkas ini'} belum disimpan. Buang perubahan?`);

    const lockEditor = (): void => {
        if (dirty && !window.confirm('Perubahan yang belum disimpan akan hilang. Kunci editor?')) return;
        lock();
    };

    const selectRepo = (id: string): void => {
        if (id === repoId || !confirmDiscard()) return;
        setFile(null);
        setFileError('');
        setRepoId(id);
    };

    const refreshTree = (): void => {
        setTree(null);
        setReload((n) => n + 1);
    };

    const openFile = async (path: string, force = false): Promise<boolean> => {
        if (!force && file !== null && file.path === path && file.repoId === repoId) return true;
        if (!confirmDiscard()) return false;
        setOpening(path);
        setFileError('');
        const res = await call({ action: 'read', repoId, path });
        setOpening('');
        if (!res.success || res.content === undefined) {
            if (!res.editorLocked) {
                setFile(null);
                setFileError(`${path}: ${res.message ?? 'Gagal membuka berkas.'}`);
            }
            return false;
        }
        const content = toLf(res.content);
        setFile({ repoId, path, content, saved: content, mtimeMs: res.mtimeMs ?? 0 });
        return true;
    };

    const reloadFile = async (): Promise<boolean> => (file ? openFile(file.path, true) : false);

    const setContent = (content: string): void => setFile((f) => (f ? { ...f, content } : f));

    /** Null bila tidak ada yang perlu disimpan. */
    const save = async (force = false): Promise<SaveResult | null> => {
        if (!file || saving || file.content === file.saved) return null;
        const snapshot = file;
        setSaving(true);
        try {
            const res = await call({
                action: 'write',
                repoId: snapshot.repoId,
                path: snapshot.path,
                content: snapshot.content,
                baseMtime: snapshot.mtimeMs,
                force,
            });
            if (res.success) {
                setFile((f) =>
                    f && f.path === snapshot.path && f.repoId === snapshot.repoId
                        ? { ...f, saved: snapshot.content, mtimeMs: res.mtimeMs ?? f.mtimeMs }
                        : f,
                );
                return { ok: true, conflict: false, message: `${snapshot.path} disimpan.` };
            }
            return { ok: false, conflict: res.conflict === true, message: res.message ?? 'Gagal menyimpan.' };
        } finally {
            setSaving(false);
        }
    };

    return {
        token,
        repoId,
        tree: currentTree,
        treeLoading,
        file,
        fileError,
        opening,
        saving,
        loggingIn,
        dirty,
        login,
        lockEditor,
        selectRepo,
        refreshTree,
        openFile,
        reloadFile,
        setContent,
        save,
    };
}

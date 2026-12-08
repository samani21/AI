'use client';

import { useEffect, useRef, useState } from 'react';
import { postJson } from '@/lib/client';
import type { TaskItem, TaskPriority, TaskStatus, TasksResponse } from '@/lib/taskTypes';

export interface TaskNotice {
    ok: boolean;
    text: string;
}

interface Loaded {
    scope: string;
    tasks: TaskItem[];
}

interface ScopedNotice extends TaskNotice {
    scope: string;
}

const NONE: TaskItem[] = [];

/**
 * Tugas milik satu repo di satu tab project (disimpan di tasks.json repo).
 * `repoId` kosong = berkas lama per tab. Ganti tab atau repo memuat ulang daftar.
 */
export function useTasks(tabId: string, repoId = '') {
    const scope = `${tabId}|${repoId}`;
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    const [noticeState, setNoticeState] = useState<ScopedNotice | null>(null);
    const [busy, setBusy] = useState(false);
    const scopeRef = useRef(scope);

    useEffect(() => {
        scopeRef.current = scope;
    }, [scope]);

    useEffect(() => {
        let alive = true;
        postJson<TasksResponse>('/api/tasks', { action: 'list', tabId, repoId })
            .then((res) => {
                if (!alive) return;
                if (res.success && res.tasks) {
                    setLoaded({ scope, tasks: res.tasks });
                    return;
                }
                setLoaded({ scope, tasks: [] });
                setNoticeState({ scope, ok: false, text: res.message ?? 'Gagal memuat tugas.' });
            })
            .catch(() => {
                if (!alive) return;
                setLoaded({ scope, tasks: [] });
                setNoticeState({ scope, ok: false, text: 'Gagal menghubungi server.' });
            });
        return () => {
            alive = false;
        };
    }, [scope, tabId, repoId]);

    const call = async (body: Record<string, unknown>): Promise<boolean> => {
        const callScope = scope;
        setBusy(true);
        try {
            const res = await postJson<TasksResponse>('/api/tasks', { ...body, tabId, repoId });
            // Repo atau tab sudah berganti selagi menunggu: jangan timpa daftar yang sedang tampil.
            if (scopeRef.current !== callScope) return res.success;
            if (res.tasks) setLoaded({ scope: callScope, tasks: res.tasks });
            setNoticeState(res.message ? { scope: callScope, ok: res.success, text: res.message } : null);
            return res.success;
        } catch {
            if (scopeRef.current === callScope) {
                setNoticeState({ scope: callScope, ok: false, text: 'Gagal menghubungi server.' });
            }
            return false;
        } finally {
            setBusy(false);
        }
    };

    const importText = (text: string) => call({ action: 'import', text });
    const add = (title: string, priority: TaskPriority, note: string) =>
        call({ action: 'add', title, priority, note });
    const setStatus = (id: string, status: TaskStatus) => call({ action: 'update', id, status });
    const setPriority = (id: string, priority: TaskPriority) => call({ action: 'update', id, priority });
    const setNote = (id: string, note: string) => call({ action: 'update', id, note });
    const remove = (id: string) => call({ action: 'delete', id });
    const clearDone = () => call({ action: 'clear-done' });

    const current = loaded !== null && loaded.scope === scope;
    const tasks = current ? loaded.tasks : NONE;
    const loading = !current;
    const notice: TaskNotice | null =
        noticeState !== null && noticeState.scope === scope
            ? { ok: noticeState.ok, text: noticeState.text }
            : null;

    return { tasks, loading, busy, notice, importText, add, setStatus, setPriority, setNote, remove, clearDone };
}

'use client';

import { useEffect, useState } from 'react';
import { postJson } from '@/lib/client';
import type { TaskItem, TaskPriority, TaskStatus, TasksResponse } from '@/lib/taskTypes';

export interface TaskNotice {
    ok: boolean;
    text: string;
}

/** Tugas milik satu tab project. Pindah tab = pasang ulang hook ini (lewat key di halaman). */
export function useTasks(tabId: string) {
    const [tasks, setTasks] = useState<TaskItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<TaskNotice | null>(null);

    useEffect(() => {
        let alive = true;
        postJson<TasksResponse>('/api/tasks', { action: 'list', tabId })
            .then((res) => {
                if (!alive) return;
                if (res.success && res.tasks) setTasks(res.tasks);
                else setNotice({ ok: false, text: res.message ?? 'Gagal memuat tugas.' });
            })
            .catch(() => {
                if (alive) setNotice({ ok: false, text: 'Gagal menghubungi server.' });
            })
            .finally(() => {
                if (alive) setLoading(false);
            });
        return () => {
            alive = false;
        };
    }, [tabId]);

    const call = async (body: Record<string, unknown>): Promise<boolean> => {
        setBusy(true);
        try {
            const res = await postJson<TasksResponse>('/api/tasks', { ...body, tabId });
            if (res.tasks) setTasks(res.tasks);
            setNotice(res.message ? { ok: res.success, text: res.message } : null);
            return res.success;
        } catch {
            setNotice({ ok: false, text: 'Gagal menghubungi server.' });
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

    return { tasks, loading, busy, notice, importText, add, setStatus, setPriority, setNote, remove, clearDone };
}

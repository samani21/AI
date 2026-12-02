'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { taskLine, tasksBlock } from '@/lib/taskCopy';
import {
    TASK_PRIORITY_LABEL,
    type TaskItem,
    type TaskPriority,
    type TaskStatus,
} from '@/lib/taskTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

const PRIORITY_TEXT: Record<TaskPriority, string> = {
    rendah: 'text-muted',
    sedang: 'text-sun',
    tinggi: 'text-fail',
};
const PRIORITY_ORDER: Record<TaskPriority, number> = { tinggi: 0, sedang: 1, rendah: 2 };
const COPIED_MS = 1800;
const ALL_KEY = 'semua';

interface Props {
    tasks: TaskItem[];
    loading: boolean;
    busy: boolean;
    onStatus: (id: string, status: TaskStatus) => unknown;
}

export function DoingTasksCard({ tasks, loading, busy, onStatus }: Props) {
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [copyFailed, setCopyFailed] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (timer.current !== null) clearTimeout(timer.current);
        },
        [],
    );

    const doing = tasks
        .filter((t) => t.status === 'dikerjakan')
        .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

    const copyText = async (key: string, text: string) => {
        if (timer.current !== null) clearTimeout(timer.current);
        try {
            await navigator.clipboard.writeText(text);
            setCopyFailed(false);
            setCopiedKey(key);
        } catch (err: unknown) {
            console.error('Gagal menyalin tugas:', err);
            setCopiedKey(null);
            setCopyFailed(true);
        }
        timer.current = setTimeout(() => {
            setCopiedKey(null);
            setCopyFailed(false);
        }, COPIED_MS);
    };

    return (
        <Card
            step={3}
            title="Tugas dikerjakan"
            actions={
                <div className="flex items-center gap-3">
                    {copyFailed && (
                        <span role="status" className="text-xs text-fail">
                            Gagal menyalin
                        </span>
                    )}
                    <span className="text-xs text-muted">{doing.length} tugas</span>
                    <Button
                        size="sm"
                        disabled={doing.length === 0}
                        onClick={() => void copyText(ALL_KEY, tasksBlock(doing))}
                    >
                        {copiedKey === ALL_KEY ? 'Tersalin' : `Salin semua (${doing.length})`}
                    </Button>
                </div>
            }
        >
            {loading ? (
                <p className="text-sm text-muted">Memuat tugas...</p>
            ) : doing.length === 0 ? (
                <p className="text-sm text-muted">Belum ada tugas yang sedang dikerjakan.</p>
            ) : (
                <ul className="space-y-2">
                    {doing.map((task) => (
                        <li key={task.id} className="rounded-lg border border-line bg-ink/40 px-3 py-2.5">
                            <div className="flex flex-wrap items-start gap-2">
                                <p className="min-w-0 flex-1 text-sm font-medium break-words text-fg">{task.title}</p>
                                <span className={`text-xs ${PRIORITY_TEXT[task.priority]}`}>
                                    {TASK_PRIORITY_LABEL[task.priority]}
                                </span>
                            </div>
                            {task.description && (
                                <p className="mt-1 text-xs break-words text-muted">{task.description}</p>
                            )}
                            {task.note && (
                                <p className="mt-1 text-xs break-words whitespace-pre-wrap text-muted">
                                    <span className="font-medium text-fg">Catatan:</span> {task.note}
                                </p>
                            )}
                            <div className="mt-2 flex items-center gap-2">
                                <Button size="sm" disabled={busy} onClick={() => onStatus(task.id, 'selesai')}>
                                    Selesai
                                </Button>
                                <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus(task.id, 'belum')}>
                                    Kembalikan
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Salin tugas ${task.title}`}
                                    icon={
                                        copiedKey === task.id ? (
                                            <Check className="size-3.5" aria-hidden />
                                        ) : (
                                            <Copy className="size-3.5" aria-hidden />
                                        )
                                    }
                                    onClick={() => void copyText(task.id, taskLine(task))}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

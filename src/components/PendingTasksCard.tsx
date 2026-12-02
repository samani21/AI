'use client';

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

interface Props {
    tasks: TaskItem[];
    loading: boolean;
    busy: boolean;
    onStatus: (id: string, status: TaskStatus) => unknown;
}

export function PendingTasksCard({ tasks, loading, busy, onStatus }: Props) {
    const pending = tasks
        .filter((t) => t.status === 'belum')
        .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

    return (
        <Card step={2} title="Tugas belum dikerjakan" actions={<span className="text-xs text-muted">{pending.length} tugas</span>}>
            {loading ? (
                <p className="text-sm text-muted">Memuat tugas...</p>
            ) : pending.length === 0 ? (
                <p className="text-sm text-muted">
                    {tasks.length === 0 ? 'Belum ada tugas di project ini.' : 'Semua tugas sudah dikerjakan.'}
                </p>
            ) : (
                <ul className="space-y-2">
                    {pending.map((task) => (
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
                            <div className="mt-2 flex gap-2">
                                <Button size="sm" disabled={busy} onClick={() => onStatus(task.id, 'dikerjakan')}>
                                    Mulai
                                </Button>
                                <Button size="sm" disabled={busy} onClick={() => onStatus(task.id, 'selesai')}>
                                    Selesai
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

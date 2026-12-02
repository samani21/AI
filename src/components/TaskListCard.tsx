'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Pencil, Trash2 } from 'lucide-react';
import {
    isTaskPriority,
    isTaskStatus,
    TASK_PRIORITIES,
    TASK_PRIORITY_LABEL,
    TASK_STATUSES,
    TASK_STATUS_LABEL,
    type TaskItem,
    type TaskPriority,
    type TaskStatus,
} from '@/lib/taskTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { TextArea } from './ui/Field';

type Filter = 'semua' | TaskStatus;

const FILTERS: Filter[] = ['semua', ...TASK_STATUSES];
const PRIORITY_TEXT: Record<TaskPriority, string> = {
    rendah: 'text-muted',
    sedang: 'text-sun',
    tinggi: 'text-fail',
};
const SELECT =
    'h-8 rounded-lg border border-line bg-ink/70 px-2 text-xs focus:border-sun/60 focus:outline-none';
const COPIED_MS = 1800;
const ALL_KEY = 'semua';
const FENCE = '`'.repeat(3);

/** Satu kolom dibuat aman untuk format baris: tanda `|` jadi `/`, baris baru jadi spasi. */
const cell = (value: string): string => value.replace(/\|/g, '/').replace(/\s*[\r\n]+\s*/g, ' ').trim();

/** Satu tugas menjadi `- judul | prioritas | deskripsi | catatan`; kolom kosong di ujung dibuang. */
function taskLine(task: TaskItem): string {
    const cols = [cell(task.title), task.priority, cell(task.description), cell(task.note)];
    while (cols.length > 2 && cols[cols.length - 1] === '') cols.pop();
    return `- ${cols.join(' | ')}`;
}

/** Banyak tugas menjadi satu blok berlabel `tugas`, bisa ditempel balik ke halaman ini. */
function tasksBlock(tasks: TaskItem[]): string {
    return [`${FENCE}tugas`, ...tasks.map(taskLine), FENCE].join('\n');
}

interface Props {
    tasks: TaskItem[];
    loading: boolean;
    busy: boolean;
    onStatus: (id: string, status: TaskStatus) => unknown;
    onPriority: (id: string, priority: TaskPriority) => unknown;
    onNote: (id: string, note: string) => Promise<boolean>;
    onRemove: (id: string) => unknown;
    onClearDone: () => unknown;
}

export function TaskListCard({
    tasks,
    loading,
    busy,
    onStatus,
    onPriority,
    onNote,
    onRemove,
    onClearDone,
}: Props) {
    const [filter, setFilter] = useState<Filter>('semua');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [copyFailed, setCopyFailed] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (timer.current !== null) clearTimeout(timer.current);
        },
        [],
    );

    const count = (f: Filter) => (f === 'semua' ? tasks.length : tasks.filter((t) => t.status === f).length);
    const done = count('selesai');
    const visible = filter === 'semua' ? tasks : tasks.filter((t) => t.status === filter);

    const clearDone = () => {
        if (window.confirm(`Hapus ${done} tugas yang sudah selesai? Ini tidak bisa dikembalikan.`)) onClearDone();
    };

    const startEdit = (task: TaskItem) => {
        setEditingId(task.id);
        setDraft(task.note);
    };
    const saveNote = async (id: string) => {
        if (await onNote(id, draft)) setEditingId(null);
    };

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
            step={2}
            title="Daftar tugas"
            actions={
                <div className="flex items-center gap-3">
                    <span className="text-xs text-muted">
                        {done} dari {tasks.length} selesai
                    </span>
                    <Button size="sm" disabled={busy || done === 0} onClick={clearDone}>
                        Bersihkan yang selesai
                    </Button>
                </div>
            }
        >
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Saring tugas">
                    {FILTERS.map((f) => (
                        <Button
                            key={f}
                            size="sm"
                            variant={filter === f ? 'primary' : 'ghost'}
                            aria-pressed={filter === f}
                            onClick={() => setFilter(f)}
                        >
                            {f === 'semua' ? 'Semua' : TASK_STATUS_LABEL[f]} ({count(f)})
                        </Button>
                    ))}
                </div>
                <div className="ml-auto flex items-center gap-2">
                    {copyFailed && (
                        <span role="status" className="text-xs text-fail">
                            Gagal menyalin
                        </span>
                    )}
                    <Button
                        size="sm"
                        disabled={visible.length === 0}
                        onClick={() => void copyText(ALL_KEY, tasksBlock(visible))}
                    >
                        {copiedKey === ALL_KEY ? 'Tersalin' : `Salin semua (${visible.length})`}
                    </Button>
                </div>
            </div>

            {loading ? (
                <p className="text-sm text-muted">Memuat tugas...</p>
            ) : visible.length === 0 ? (
                <p className="text-sm text-muted">
                    {tasks.length === 0 ? 'Belum ada tugas di project ini.' : 'Tidak ada tugas dengan status ini.'}
                </p>
            ) : (
                <ul className="space-y-2">
                    {visible.map((task) => (
                        <li
                            key={task.id}
                            className="flex flex-wrap items-start gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5"
                        >
                            <div className="min-w-0 flex-1">
                                <p
                                    className={`text-sm font-medium break-words ${
                                        task.status === 'selesai' ? 'text-muted line-through' : 'text-fg'
                                    }`}
                                >
                                    {task.title}
                                </p>
                                {task.description && (
                                    <p className="mt-1 text-xs break-words text-muted">{task.description}</p>
                                )}
                                {task.note && editingId !== task.id && (
                                    <p className="mt-1 text-xs break-words whitespace-pre-wrap text-muted">
                                        <span className="font-medium text-fg">Catatan:</span> {task.note}
                                    </p>
                                )}
                            </div>
                            <select
                                aria-label={`Prioritas: ${task.title}`}
                                value={task.priority}
                                disabled={busy}
                                className={`${SELECT} ${PRIORITY_TEXT[task.priority]}`}
                                onChange={(e) => {
                                    if (isTaskPriority(e.target.value)) onPriority(task.id, e.target.value);
                                }}
                            >
                                {TASK_PRIORITIES.map((p) => (
                                    <option key={p} value={p}>
                                        {TASK_PRIORITY_LABEL[p]}
                                    </option>
                                ))}
                            </select>
                            <select
                                aria-label={`Status: ${task.title}`}
                                value={task.status}
                                disabled={busy}
                                className={`${SELECT} text-fg`}
                                onChange={(e) => {
                                    if (isTaskStatus(e.target.value)) onStatus(task.id, e.target.value);
                                }}
                            >
                                {TASK_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {TASK_STATUS_LABEL[s]}
                                    </option>
                                ))}
                            </select>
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
                            <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Ubah catatan ${task.title}`}
                                disabled={busy}
                                icon={<Pencil className="size-3.5" aria-hidden />}
                                onClick={() => startEdit(task)}
                            />
                            <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Hapus tugas ${task.title}`}
                                disabled={busy}
                                icon={<Trash2 className="size-3.5" aria-hidden />}
                                onClick={() => onRemove(task.id)}
                            />
                            {editingId === task.id && (
                                <div className="w-full space-y-2">
                                    <TextArea
                                        aria-label={`Catatan: ${task.title}`}
                                        rows={3}
                                        value={draft}
                                        maxLength={1000}
                                        placeholder="Catatan, misalnya berkas yang perlu dikirim"
                                        onChange={(e) => setDraft(e.target.value)}
                                    />
                                    <div className="flex gap-2">
                                        <Button
                                            size="sm"
                                            variant="primary"
                                            loading={busy}
                                            onClick={() => void saveNote(task.id)}
                                        >
                                            Simpan
                                        </Button>
                                        <Button size="sm" disabled={busy} onClick={() => setEditingId(null)}>
                                            Batal
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

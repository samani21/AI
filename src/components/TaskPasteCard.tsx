'use client';

import { useState } from 'react';
import type { TaskNotice } from '@/hooks/useTasks';
import { isTaskPriority, TASK_PRIORITIES, TASK_PRIORITY_LABEL, type TaskPriority } from '@/lib/taskTypes';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextArea, TextInput } from './ui/Field';

interface Props {
    busy: boolean;
    notice: TaskNotice | null;
    onImport: (text: string) => Promise<boolean>;
    onAdd: (title: string, priority: TaskPriority, note: string) => Promise<boolean>;
}

export function TaskPasteCard({ busy, notice, onImport, onAdd }: Props) {
    const [text, setText] = useState('');
    const [title, setTitle] = useState('');
    const [note, setNote] = useState('');
    const [priority, setPriority] = useState<TaskPriority>('sedang');

    const submitImport = async () => {
        if (await onImport(text)) setText('');
    };
    const submitAdd = async () => {
        if (await onAdd(title, priority, note)) {
            setTitle('');
            setNote('');
        }
    };

    return (
        <Card step={1} title="Tambah tugas">
            <div className="space-y-4">
                <Field
                    label="Tempel tugas dari Claude"
                    htmlFor="task-paste"
                    hint="Salin blok kode berlabel tugas, atau daftar baris yang diawali tanda minus. Bentuk baris: - judul | prioritas | deskripsi | catatan (catatan boleh dihilangkan)"
                >
                    <TextArea
                        id="task-paste"
                        rows={6}
                        value={text}
                        placeholder={
                            '- Buat halaman login | tinggi | form email dan kata sandi | kirim: src/app/login/page.tsx, src/lib/auth.ts\n- Rapikan tampilan tabel'
                        }
                        onChange={(e) => setText(e.target.value)}
                    />
                </Field>
                <Button variant="primary" size="md" loading={busy} disabled={!text.trim()} onClick={submitImport}>
                    Tambah dari tempelan
                </Button>

                <div className="space-y-3 border-t border-line pt-4">
                    <Field label="Atau ketik satu tugas" htmlFor="task-title">
                        <div className="flex flex-wrap items-center gap-2">
                            <TextInput
                                id="task-title"
                                className="min-w-48 flex-1"
                                value={title}
                                maxLength={200}
                                placeholder="Judul tugas"
                                onChange={(e) => setTitle(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && title.trim() && !busy) void submitAdd();
                                }}
                            />
                            <select
                                aria-label="Prioritas tugas baru"
                                value={priority}
                                className="h-10 rounded-lg border border-line bg-ink/70 px-2 text-sm text-fg focus:border-sun/60 focus:outline-none"
                                onChange={(e) => {
                                    if (isTaskPriority(e.target.value)) setPriority(e.target.value);
                                }}
                            >
                                {TASK_PRIORITIES.map((p) => (
                                    <option key={p} value={p}>
                                        {TASK_PRIORITY_LABEL[p]}
                                    </option>
                                ))}
                            </select>
                            <Button size="md" loading={busy} disabled={!title.trim()} onClick={submitAdd}>
                                Tambah
                            </Button>
                        </div>
                    </Field>
                    <Field
                        label="Catatan (opsional)"
                        htmlFor="task-note"
                        hint="Misalnya berkas apa saja yang perlu dikirim ke Claude untuk tugas ini."
                    >
                        <TextArea
                            id="task-note"
                            rows={2}
                            value={note}
                            maxLength={1000}
                            placeholder="Contoh: kirim src/lib/taskStore.ts dan src/app/api/tasks/route.ts"
                            onChange={(e) => setNote(e.target.value)}
                        />
                    </Field>
                </div>

                {notice && (
                    <p role="status" className={`text-xs ${notice.ok ? 'text-muted' : 'text-fail'}`}>
                        {notice.text}
                    </p>
                )}
            </div>
        </Card>
    );
}

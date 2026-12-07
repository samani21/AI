'use client';

import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ProjectTab } from '@/lib/types';

interface Props {
    tabs: ProjectTab[];
    activeId: string;
    busy: boolean;
    onSelect: (id: string) => unknown;
    onAdd: () => unknown;
    onRename: (id: string, name: string) => unknown;
    onClose: (id: string) => unknown;
}

export function ProjectTabs({ tabs, activeId, busy, onSelect, onAdd, onRename, onClose }: Props) {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    const cancelled = useRef(false);
    const canClose = tabs.length > 1;

    const startEdit = (tab: ProjectTab) => {
        cancelled.current = false;
        setDraft(tab.name);
        setEditingId(tab.id);
    };

    const commit = () => {
        if (editingId === null) return;
        const id = editingId;
        const name = draft.trim();
        const current = tabs.find((t) => t.id === id);
        setEditingId(null);
        if (!cancelled.current && name && current && name !== current.name) onRename(id, name);
    };

    const close = (tab: ProjectTab) => {
        if (window.confirm(`Tutup tab "${tab.name}"? Pengaturan project ini ikut dihapus dan tidak bisa dikembalikan.`)) {
            onClose(tab.id);
        }
    };

    return (
        <div className="border-b border-line bg-panel/50">
            <div
                role="tablist"
                aria-label="Project"
                className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-3 py-2 sm:px-6"
            >
                {tabs.map((tab) => {
                    const active = tab.id === activeId;
                    return (
                        <div
                            key={tab.id}
                            className={`flex h-10 max-w-48 min-w-28 shrink-0 items-center gap-2 rounded-xl border pr-1.5 pl-3.5 text-xs transition-colors sm:h-8 sm:max-w-56 sm:min-w-32 ${
                                active
                                    ? 'border-line bg-raised text-fg shadow-sm'
                                    : 'border-transparent text-muted hover:bg-raised/60 hover:text-fg'
                            }`}
                        >
                            <span
                                aria-hidden
                                className={`size-1.5 shrink-0 rounded-full ${active ? 'bg-sun' : 'bg-line'}`}
                            />
                            {editingId === tab.id ? (
                                <input
                                    autoFocus
                                    value={draft}
                                    maxLength={80}
                                    aria-label="Nama tab"
                                    className="min-w-0 flex-1 bg-transparent text-xs text-fg outline-none"
                                    onChange={(e) => setDraft(e.target.value)}
                                    onBlur={commit}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') commit();
                                        if (e.key === 'Escape') {
                                            cancelled.current = true;
                                            setEditingId(null);
                                        }
                                    }}
                                />
                            ) : (
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    disabled={busy}
                                    title={active ? `${tab.name} (klik dua kali untuk ganti nama)` : tab.name}
                                    className="h-full min-w-0 flex-1 truncate text-left font-medium"
                                    onClick={() => onSelect(tab.id)}
                                    onDoubleClick={() => {
                                        if (active) startEdit(tab);
                                    }}
                                >
                                    {tab.name}
                                </button>
                            )}
                            {canClose && editingId !== tab.id && (
                                <button
                                    type="button"
                                    aria-label={`Tutup tab ${tab.name}`}
                                    disabled={busy}
                                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-line hover:text-fg sm:size-6"
                                    onClick={() => close(tab)}
                                >
                                    <X className="size-3.5" aria-hidden />
                                </button>
                            )}
                        </div>
                    );
                })}
                <button
                    type="button"
                    aria-label="Tambah project baru"
                    title="Project baru"
                    disabled={busy || tabs.length >= 12}
                    className="grid size-10 shrink-0 place-items-center rounded-xl border border-dashed border-line text-muted transition-colors hover:border-sun/50 hover:text-fg disabled:opacity-40 sm:size-8"
                    onClick={() => onAdd()}
                >
                    <Plus className="size-4" aria-hidden />
                </button>
            </div>
        </div>
    );
}

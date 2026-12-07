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
        <div className="border-b border-line bg-panel/40">
            <div
                role="tablist"
                aria-label="Project"
                className="no-scrollbar mx-auto flex max-w-7xl items-end gap-1 overflow-x-auto px-3 pt-2 sm:px-6"
            >
                {tabs.map((tab) => {
                    const active = tab.id === activeId;
                    return (
                        <div
                            key={tab.id}
                            className={`relative flex max-w-44 min-w-24 shrink-0 items-center gap-1 rounded-t-lg border border-b-0 px-3 py-2 text-xs transition-colors sm:max-w-56 sm:min-w-28 sm:py-1.5 ${
                                active ? 'border-line bg-ink text-fg' : 'border-transparent text-muted hover:bg-panel hover:text-fg'
                            }`}
                        >
                            {active && (
                                <span
                                    aria-hidden
                                    className="pointer-events-none absolute inset-x-2 top-0 h-0.5 rounded-full bg-linear-to-r from-sun to-fe"
                                />
                            )}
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
                                    className="min-w-0 flex-1 truncate text-left"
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
                                    className="grid size-6 shrink-0 place-items-center rounded text-muted hover:bg-line hover:text-fg sm:size-4"
                                    onClick={() => close(tab)}
                                >
                                    <X className="size-3" aria-hidden />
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
                    className="mb-1 ml-1 grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-panel hover:text-fg sm:size-6"
                    onClick={() => onAdd()}
                >
                    <Plus className="size-3.5" aria-hidden />
                </button>
            </div>
        </div>
    );
}

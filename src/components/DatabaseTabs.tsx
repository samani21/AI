'use client';

import { Plus } from 'lucide-react';
import type { DbConnection } from '@/lib/types';

const MAX_TABS = 12;

interface Props {
    connections: DbConnection[];
    activeId: string;
    busy: boolean;
    onSelect: (id: string) => void;
    onAdd: () => void;
}

/** Satu database = satu tab. */
export function DatabaseTabs({ connections, activeId, busy, onSelect, onAdd }: Props) {
    return (
        <div role="tablist" aria-label="Database" className="flex items-end gap-1 overflow-x-auto border-b border-line">
            {connections.map((conn) => {
                const active = conn.id === activeId;
                return (
                    <button
                        key={conn.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        disabled={busy}
                        title={`${conn.database} (${conn.host}:${conn.port})`}
                        className={`max-w-56 min-w-28 truncate rounded-t-lg border border-b-0 px-3 py-1.5 text-left text-xs transition-colors ${active ? 'border-line bg-ink text-fg' : 'border-transparent text-muted hover:bg-panel hover:text-fg'
                            }`}
                        onClick={() => onSelect(conn.id)}
                    >
                        {conn.name}
                    </button>
                );
            })}
            <button
                type="button"
                aria-label="Tambah database"
                title="Database baru"
                disabled={busy || connections.length >= MAX_TABS}
                className="mb-1 ml-1 flex h-6 shrink-0 items-center gap-1 rounded-md px-2 text-xs text-muted transition-colors hover:bg-panel hover:text-fg disabled:opacity-40"
                onClick={onAdd}
            >
                <Plus className="size-3.5" aria-hidden />
                Database
            </button>
        </div>
    );
}
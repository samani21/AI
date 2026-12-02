'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import type { DbTable } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { TextInput } from './ui/Field';

interface Props {
    tables: DbTable[];
    selected: string;
    onSelect: (name: string) => void;
    /** Salin struktur dan relasi satu tabel. */
    onCopy: (table: DbTable) => void;
}

export function DatabaseTableList({ tables, selected, onSelect, onCopy }: Props) {
    const [query, setQuery] = useState('');
    const needle = query.trim().toLowerCase();
    const shown = needle ? tables.filter((t) => t.name.toLowerCase().includes(needle)) : tables;

    return (
        <Card title={`Tabel (${tables.length})`}>
            <TextInput
                aria-label="Cari tabel"
                placeholder="Cari tabel..."
                value={query}
                className="mb-3"
                onChange={(e) => setQuery(e.target.value)}
            />
            {shown.length === 0 ? (
                <p className="text-xs text-muted">{tables.length === 0 ? 'Database ini belum punya tabel.' : 'Tidak ada yang cocok.'}</p>
            ) : (
                <ul className="max-h-[65vh] divide-y divide-line overflow-y-auto rounded-lg border border-line">
                    {shown.map((table) => {
                        const active = table.name === selected;
                        return (
                            <li key={table.name} className={`flex items-center gap-1 ${active ? 'bg-sun/10' : ''}`}>
                                <button
                                    type="button"
                                    aria-current={active ? 'true' : undefined}
                                    className="min-w-0 flex-1 px-3 py-2 text-left hover:bg-raised/50"
                                    onClick={() => onSelect(table.name)}
                                >
                                    <span className="block truncate font-mono text-xs font-medium text-fg">{table.name}</span>
                                    <span className="block text-[11px] text-muted">
                                        {table.columns.length} kolom · {table.foreignKeys.length} FK keluar · {table.referencedBy.length} masuk
                                    </span>
                                </button>
                                <Button
                                    variant="ghost"
                                    className="mr-2"
                                    aria-label={`Salin struktur ${table.name}`}
                                    title="Salin struktur dan relasi"
                                    icon={<Copy className="size-3.5" aria-hidden />}
                                    onClick={() => onCopy(table)}
                                />
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}
'use client';

import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';
import type { DbForeignKey, DbTable } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

const KEY_LABEL: Record<string, string> = { PRI: 'PK', UNI: 'UNIQUE', MUL: 'INDEX' };
const COLUMN_HEADS = ['#', 'Kolom', 'Tipe', 'Null', 'Kunci', 'Default', 'Keterangan'];

interface SectionProps {
    title: string;
    count: number;
    children: ReactNode;
}

function Section({ title, count, children }: SectionProps) {
    return (
        <section className="mt-5 first:mt-0">
            <h3 className="mb-2 text-xs font-semibold text-fg">
                {title} <span className="font-normal text-muted">({count})</span>
            </h3>
            {count === 0 ? <p className="text-xs text-muted">Tidak ada.</p> : children}
        </section>
    );
}

interface LinkProps {
    name: string;
    onSelect: (name: string) => void;
}

/** Tabel di database lain (berawalan "skema.") hanya teks, tidak bisa dibuka. */
function TableLink({ name, onSelect }: LinkProps) {
    if (name.includes('.')) return <span className="font-mono text-fg">{name}</span>;
    return (
        <button type="button" className="font-mono text-sun hover:underline" onClick={() => onSelect(name)}>
            {name}
        </button>
    );
}

interface RelationProps {
    items: DbForeignKey[];
    side: 'out' | 'in';
    onSelect: (name: string) => void;
}

function RelationList({ items, side, onSelect }: RelationProps) {
    return (
        <ul className="space-y-1.5 text-xs">
            {items.map((fk) => (
                <li key={`${fk.table}.${fk.name}`} className="rounded-lg border border-line px-3 py-2">
                    <div className="text-fg">
                        {side === 'out' ? (
                            <>
                                <span className="font-mono">({fk.columns.join(', ')})</span> {'->'}{' '}
                                <TableLink name={fk.refTable} onSelect={onSelect} />
                                <span className="font-mono">({fk.refColumns.join(', ')})</span>
                            </>
                        ) : (
                            <>
                                <TableLink name={fk.table} onSelect={onSelect} />
                                <span className="font-mono">({fk.columns.join(', ')})</span> {'->'}{' '}
                                <span className="font-mono">({fk.refColumns.join(', ')})</span>
                            </>
                        )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">
                        {fk.name} · ON DELETE {fk.onDelete} · ON UPDATE {fk.onUpdate}
                    </div>
                </li>
            ))}
        </ul>
    );
}

interface Props {
    table: DbTable;
    onSelect: (name: string) => void;
    onCopy: (table: DbTable) => void;
}

export function DatabaseTableDetail({ table, onSelect, onCopy }: Props) {
    return (
        <Card
            title={table.name}
            actions={
                <Button icon={<Copy className="size-3.5" aria-hidden />} onClick={() => onCopy(table)}>
                    Salin struktur dan relasi
                </Button>
            }
        >
            <p className="mb-4 text-xs text-muted">
                {table.type}
                {table.type === 'BASE TABLE' ? ` · ~${table.rows} baris (perkiraan)` : ''}
            </p>

            <Section title="Kolom" count={table.columns.length}>
                <div className="overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-[640px] text-left text-xs">
                        <thead className="bg-raised/60 text-muted">
                            <tr>
                                {COLUMN_HEADS.map((head) => (
                                    <th key={head} className="px-3 py-2 font-medium">
                                        {head}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {table.columns.map((col, i) => (
                                <tr key={col.name} className="border-t border-line">
                                    <td className="px-3 py-1.5 text-muted">{i + 1}</td>
                                    <td className="px-3 py-1.5 font-mono text-fg">{col.name}</td>
                                    <td className="px-3 py-1.5 font-mono text-muted">{col.type}</td>
                                    <td className="px-3 py-1.5">{col.nullable ? 'YA' : 'TIDAK'}</td>
                                    <td className="px-3 py-1.5 text-sun">{KEY_LABEL[col.key] ?? col.key}</td>
                                    <td className="px-3 py-1.5 font-mono text-muted">
                                        {col.hasDefault ? col.defaultValue || '(kosong)' : ''}
                                    </td>
                                    <td className="px-3 py-1.5 text-muted">
                                        {[col.extra, col.comment].filter(Boolean).join(' · ')}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>

            <Section title="Index" count={table.indexes.length}>
                <ul className="space-y-1 font-mono text-xs text-fg">
                    {table.indexes.map((index) => (
                        <li key={index.name}>
                            {index.name === 'PRIMARY' ? 'PRIMARY KEY' : `${index.name} ${index.unique ? 'UNIQUE' : 'INDEX'}`} (
                            {index.columns.join(', ')})
                        </li>
                    ))}
                </ul>
            </Section>

            <Section title="Relasi keluar (FK dari tabel ini)" count={table.foreignKeys.length}>
                <RelationList items={table.foreignKeys} side="out" onSelect={onSelect} />
            </Section>

            <Section title="Relasi masuk (tabel lain yang menunjuk ke sini)" count={table.referencedBy.length}>
                <RelationList items={table.referencedBy} side="in" onSelect={onSelect} />
            </Section>
        </Card>
    );
}
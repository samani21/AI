// Teks struktur tabel untuk ditempel ke Claude saat refactor (murni, dipakai di client).
import type { DbColumn, DbForeignKey, DbIndex, DbSchema, DbTable } from './types';

const KEY_LABEL: Record<string, string> = { PRI: 'PK', UNI: 'UNIQUE', MUL: 'INDEX' };

function columnLine(c: DbColumn): string {
    const parts = [c.name, c.type, c.nullable ? 'NULL' : 'NOT NULL'];
    const key = KEY_LABEL[c.key];
    if (key) parts.push(key);
    if (c.hasDefault) parts.push(`DEFAULT ${c.defaultValue || '(kosong)'}`);
    if (c.extra) parts.push(c.extra);
    if (c.comment) parts.push(`-- ${c.comment}`);
    return `- ${parts.join(' ')}`;
}

function indexLine(i: DbIndex): string {
    const cols = i.columns.join(', ');
    if (i.name === 'PRIMARY') return `- PRIMARY KEY (${cols})`;
    return `- ${i.name} ${i.unique ? 'UNIQUE' : 'INDEX'} (${cols})`;
}

const rules = (fk: DbForeignKey): string => `[${fk.name}; ON DELETE ${fk.onDelete}, ON UPDATE ${fk.onUpdate}]`;

const outgoingLine = (fk: DbForeignKey): string =>
    `- (${fk.columns.join(', ')}) -> ${fk.refTable}(${fk.refColumns.join(', ')}) ${rules(fk)}`;

const incomingLine = (fk: DbForeignKey): string =>
    `- ${fk.table}(${fk.columns.join(', ')}) -> (${fk.refColumns.join(', ')}) ${rules(fk)}`;

const orNone = (lines: string[]): string[] => (lines.length > 0 ? lines : ['- (tidak ada)']);

export function formatTable(table: DbTable): string {
    const meta = [table.type, table.type === 'BASE TABLE' ? `~${table.rows} baris` : ''].filter(Boolean).join(', ');
    return [
        `TABEL ${table.name} (${meta})`,
        'Kolom:',
        ...orNone(table.columns.map(columnLine)),
        'Index:',
        ...orNone(table.indexes.map(indexLine)),
        'Relasi keluar (FK dari tabel ini):',
        ...orNone(table.foreignKeys.map(outgoingLine)),
        'Relasi masuk (tabel lain yang menunjuk ke sini):',
        ...orNone(table.referencedBy.map(incomingLine)),
    ].join('\n');
}

export function formatSchema(schema: DbSchema): string {
    return [`DATABASE ${schema.database}`, ...schema.tables.map(formatTable)].join('\n\n');
}

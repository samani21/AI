// Khusus server: membaca struktur database lewat mysql CLI (execFile, tanpa shell).
// Hanya SELECT ke information_schema dengan SQL tetap; nama database selalu lewat --database.
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { StoredConnection } from './dbConnections';
import { HttpError } from './response';
import type { DbForeignKey, DbIndex, DbSchema, DbTable } from './types';

const execFileAsync = promisify(execFile);
const EXEC_OPTIONS = {
    maxBuffer: 20 * 1024 * 1024,
    timeout: 30 * 1000,
    windowsHide: true,
    encoding: 'utf8' as const,
};

interface ExecFailure {
    code?: string | number;
    killed?: boolean;
    stderr?: string;
    message?: string;
}

const isExecFailure = (v: unknown): v is ExecFailure => typeof v === 'object' && v !== null;

const SQL_TABLES = [
    'SELECT TABLE_NAME, TABLE_TYPE, IFNULL(TABLE_ROWS, 0)',
    'FROM information_schema.TABLES',
    'WHERE TABLE_SCHEMA = DATABASE()',
    'ORDER BY TABLE_NAME',
].join(' ');

const SQL_COLUMNS = [
    'SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE,',
    'IF(COLUMN_DEFAULT IS NULL, 0, 1), IFNULL(COLUMN_DEFAULT, \'\'),',
    'COLUMN_KEY, EXTRA, COLUMN_COMMENT',
    'FROM information_schema.COLUMNS',
    'WHERE TABLE_SCHEMA = DATABASE()',
    'ORDER BY TABLE_NAME, ORDINAL_POSITION',
].join(' ');

const SQL_INDEXES = [
    'SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME',
    'FROM information_schema.STATISTICS',
    'WHERE TABLE_SCHEMA = DATABASE()',
    'ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX',
].join(' ');

const SQL_FOREIGN_KEYS = [
    'SELECT k.TABLE_NAME, k.CONSTRAINT_NAME, k.COLUMN_NAME,',
    'IF(k.REFERENCED_TABLE_SCHEMA = DATABASE(), \'\', k.REFERENCED_TABLE_SCHEMA),',
    'k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME, r.UPDATE_RULE, r.DELETE_RULE',
    'FROM information_schema.KEY_COLUMN_USAGE k',
    'JOIN information_schema.REFERENTIAL_CONSTRAINTS r',
    'ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME AND r.TABLE_NAME = k.TABLE_NAME',
    'WHERE k.TABLE_SCHEMA = DATABASE() AND k.REFERENCED_TABLE_NAME IS NOT NULL',
    'ORDER BY k.TABLE_NAME, k.CONSTRAINT_NAME, k.ORDINAL_POSITION',
].join(' ');

/** Mode --batch menulis \n, \t, \0, dan \\ sebagai escape. */
const unescapeCell = (v: string): string =>
    v.replace(/\\([\\nt0])/g, (_m, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c === '0' ? '\0' : '\\'));

function parseRows(stdout: string): string[][] {
    return stdout
        .split(/\r?\n/)
        .filter((line) => line !== '')
        .map((line) => line.split('\t').map(unescapeCell));
}

function toHttpError(err: unknown, conn: StoredConnection): HttpError {
    if (!isExecFailure(err)) return new HttpError(500, 'Gagal menjalankan mysql.');
    if (err.code === 'ENOENT') {
        return new HttpError(400, `Berkas mysql tidak ditemukan di ${conn.mysqlPath}. Periksa path-nya.`);
    }
    if (err.killed) return new HttpError(504, 'mysql melebihi batas waktu 30 detik.');
    const detail =
        (err.stderr ?? '')
            .trim()
            .split(/\r?\n/)
            .find((line) => line !== '') ??
        err.message ??
        'Gagal menjalankan mysql.';
    return new HttpError(502, `mysql gagal: ${detail}`);
}

async function runQuery(conn: StoredConnection, sql: string): Promise<string[][]> {
    const args = [
        `--host=${conn.host}`,
        `--port=${conn.port}`,
        `--user=${conn.user}`,
        `--database=${conn.database}`,
        '--batch',
        '--skip-column-names',
        '--default-character-set=utf8mb4',
        `--execute=${sql}`,
    ];
    // Kata sandi lewat env supaya tidak tampil di daftar proses. Kosong = pakai MYSQL_PWD mesin bila ada.
    const env = conn.password ? { ...process.env, MYSQL_PWD: conn.password } : process.env;
    try {
        const { stdout } = await execFileAsync(conn.mysqlPath, args, { ...EXEC_OPTIONS, env });
        return parseRows(stdout);
    } catch (err: unknown) {
        throw toHttpError(err, conn);
    }
}

export async function readSchema(conn: StoredConnection): Promise<DbSchema> {
    const [tableRows, columnRows, indexRows, fkRows] = await Promise.all([
        runQuery(conn, SQL_TABLES),
        runQuery(conn, SQL_COLUMNS),
        runQuery(conn, SQL_INDEXES),
        runQuery(conn, SQL_FOREIGN_KEYS),
    ]);

    const tables = new Map<string, DbTable>();
    for (const row of tableRows) {
        if (row.length < 3) continue;
        const [name, type, rows] = row;
        tables.set(name, { name, type, rows: Number(rows) || 0, columns: [], indexes: [], foreignKeys: [], referencedBy: [] });
    }

    for (const row of columnRows) {
        const table = tables.get(row[0]);
        if (!table || row.length < 9) continue;
        const [, name, type, nullable, hasDefault, defaultValue, key, extra, comment] = row;
        table.columns.push({
            name,
            type,
            nullable: nullable === 'YES',
            hasDefault: hasDefault === '1',
            defaultValue,
            key,
            extra,
            comment,
        });
    }

    const indexMap = new Map<string, DbIndex>();
    for (const row of indexRows) {
        const table = tables.get(row[0]);
        if (!table || row.length < 5) continue;
        const [, name, nonUnique, , column] = row;
        const mapKey = `${table.name}\0${name}`;
        let index = indexMap.get(mapKey);
        if (!index) {
            index = { name, unique: nonUnique === '0', columns: [] };
            indexMap.set(mapKey, index);
            table.indexes.push(index);
        }
        index.columns.push(column);
    }

    const fkMap = new Map<string, DbForeignKey>();
    for (const row of fkRows) {
        const table = tables.get(row[0]);
        if (!table || row.length < 8) continue;
        const [, name, column, refSchema, refName, refColumn, onUpdate, onDelete] = row;
        const mapKey = `${table.name}\0${name}`;
        let fk = fkMap.get(mapKey);
        if (!fk) {
            fk = {
                name,
                table: table.name,
                columns: [],
                refTable: refSchema ? `${refSchema}.${refName}` : refName,
                refColumns: [],
                onUpdate,
                onDelete,
            };
            fkMap.set(mapKey, fk);
            table.foreignKeys.push(fk);
            if (!refSchema) tables.get(refName)?.referencedBy.push(fk);
        }
        fk.columns.push(column);
        fk.refColumns.push(refColumn);
    }

    return { database: conn.database, tables: [...tables.values()] };
}

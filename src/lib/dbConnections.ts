// Khusus server: koneksi database disimpan per tab project di bot-databases/<idTab>.json.
// Kata sandi hanya ada di berkas itu dan tidak pernah dikirim ke client.
import { randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { HttpError } from './response';
import type { DbConnection } from './types';

export interface StoredConnection {
    id: string;
    name: string;
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    mysqlPath: string;
}

const DIR = path.join(process.cwd(), 'bot-databases');
const MAX_CONNECTIONS = 12;
const TAB_ID_REGEX = /^p-[a-z0-9]{1,16}$/;
const CONN_ID_REGEX = /^d-[a-f0-9]{8}$/;
const HOST_REGEX = /^[A-Za-z0-9_.][A-Za-z0-9_.:-]{0,99}$/;
const USER_REGEX = /^[A-Za-z0-9_.$@][A-Za-z0-9_.$@-]{0,63}$/;
const DATABASE_REGEX = /^[A-Za-z0-9_$][A-Za-z0-9_$-]{0,63}$/;
const MYSQL_BIN_REGEX = /^mysql(?:\.exe)?$/i;

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Id tab dipakai sebagai nama berkas, jadi bentuknya harus persis seperti id tab project. */
export function assertTabId(value: unknown): string {
    if (typeof value !== 'string' || !TAB_ID_REGEX.test(value)) {
        throw new HttpError(400, 'Id tab project tidak valid.');
    }
    return value;
}

const fileOf = (tabId: string): string => path.join(DIR, `${tabId}.json`);

function newId(taken: string[]): string {
    let id = `d-${randomBytes(4).toString('hex')}`;
    while (taken.includes(id)) id = `d-${randomBytes(4).toString('hex')}`;
    return id;
}

/** Validasi isian koneksi (tanpa id dan kata sandi). Nilai ini nanti jadi argumen mysql, jadi dibatasi ketat. */
function cleanFields(src: Record<string, unknown>): Omit<StoredConnection, 'id' | 'password'> {
    const database = text(src.database, 64);
    const host = text(src.host, 100) || '127.0.0.1';
    const user = text(src.user, 64) || 'root';
    const mysqlPath = text(src.mysqlPath, 300);
    const port = Number(src.port) || 3306;

    if (!DATABASE_REGEX.test(database)) {
        throw new HttpError(400, 'Nama database kosong atau memuat karakter yang tidak diizinkan.');
    }
    if (!HOST_REGEX.test(host)) throw new HttpError(400, 'Host tidak valid.');
    if (!USER_REGEX.test(user)) throw new HttpError(400, 'Nama pengguna tidak valid.');
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new HttpError(400, 'Port harus angka 1 sampai 65535.');
    }
    if (!path.isAbsolute(mysqlPath) || !MYSQL_BIN_REGEX.test(path.basename(mysqlPath))) {
        throw new HttpError(400, 'Path mysql harus absolut dan menunjuk ke berkas mysql atau mysql.exe.');
    }
    return { name: text(src.name, 60) || database, host, port, user, database, mysqlPath };
}

function parseStored(item: unknown): StoredConnection | null {
    if (!isRecord(item) || typeof item.id !== 'string' || !CONN_ID_REGEX.test(item.id)) return null;
    try {
        return {
            id: item.id,
            password: typeof item.password === 'string' ? item.password : '',
            ...cleanFields(item),
        };
    } catch {
        return null;
    }
}

async function readAll(tabId: string): Promise<StoredConnection[]> {
    try {
        const raw: unknown = JSON.parse(await fs.readFile(fileOf(tabId), 'utf-8'));
        if (!isRecord(raw) || !Array.isArray(raw.connections)) return [];
        const list: StoredConnection[] = [];
        for (const item of raw.connections.slice(0, MAX_CONNECTIONS)) {
            const conn = parseStored(item);
            if (conn && !list.some((c) => c.id === conn.id)) list.push(conn);
        }
        return list;
    } catch {
        return [];
    }
}

async function writeAll(tabId: string, connections: StoredConnection[]): Promise<void> {
    await fs.mkdir(DIR, { recursive: true });
    await fs.writeFile(fileOf(tabId), JSON.stringify({ connections }, null, 2), 'utf-8');
}

const toPublic = (c: StoredConnection): DbConnection => ({
    id: c.id,
    name: c.name,
    host: c.host,
    port: c.port,
    user: c.user,
    database: c.database,
    mysqlPath: c.mysqlPath,
    hasPassword: c.password !== '',
});

export async function listConnections(tabId: string): Promise<DbConnection[]> {
    return (await readAll(tabId)).map(toPublic);
}

export async function findConnection(tabId: string, id: unknown): Promise<StoredConnection> {
    const found = (await readAll(tabId)).find((c) => c.id === id);
    if (!found) throw new HttpError(404, 'Koneksi database tidak ditemukan.');
    return found;
}

/**
 * Simpan koneksi baru (tanpa id) atau ubah yang ada (dengan id).
 * Kata sandi kosong = pertahankan yang lama; `clearPassword` menghapusnya.
 */
export async function saveConnection(
    tabId: string,
    input: unknown,
): Promise<{ connections: DbConnection[]; connection: DbConnection }> {
    if (!isRecord(input)) throw new HttpError(400, 'Data koneksi tidak valid.');
    const list = await readAll(tabId);

    const existing = typeof input.id === 'string' ? list.find((c) => c.id === input.id) : undefined;
    if (typeof input.id === 'string' && !existing) throw new HttpError(404, 'Koneksi database tidak ditemukan.');
    if (!existing && list.length >= MAX_CONNECTIONS) {
        throw new HttpError(400, `Maksimal ${MAX_CONNECTIONS} database per project.`);
    }

    const fields = cleanFields(input);
    const typed = typeof input.password === 'string' ? input.password.slice(0, 200) : '';
    const password = input.clearPassword === true ? '' : typed !== '' ? typed : (existing?.password ?? '');

    const saved: StoredConnection = { id: existing?.id ?? newId(list.map((c) => c.id)), password, ...fields };
    const next = existing ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved];
    await writeAll(tabId, next);
    return { connections: next.map(toPublic), connection: toPublic(saved) };
}

export async function deleteConnection(tabId: string, id: unknown): Promise<DbConnection[]> {
    const list = await readAll(tabId);
    if (!list.some((c) => c.id === id)) throw new HttpError(404, 'Koneksi database tidak ditemukan.');
    const next = list.filter((c) => c.id !== id);
    await writeAll(tabId, next);
    return next.map(toPublic);
}

import { readFile, rename, writeFile } from 'fs/promises';
import path from 'path';
import { MARK_TTL_MS, MAX_ACCOUNTS, isEmail, normalizeEmail, type GoogleAccount } from './akunGoogleTypes';
import { HttpError } from './response';

const FILE_NAME = 'akun-google.json';
const BROKEN = `${FILE_NAME} rusak. Perbaiki atau hapus berkasnya.`;

const fileOf = (): string => path.join(process.cwd(), FILE_NAME);

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNotFound(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 'ENOENT';
}

function parse(text: string): GoogleAccount[] {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new HttpError(500, BROKEN);
    }
    const list: unknown[] | null = isRecord(data) && Array.isArray(data.accounts) ? data.accounts : null;
    if (!list) throw new HttpError(500, BROKEN);

    const result: GoogleAccount[] = [];
    for (const item of list) {
        if (!isRecord(item) || typeof item.email !== 'string') continue;
        const email = normalizeEmail(item.email);
        if (!email) continue;
        const markedAt =
            typeof item.markedAt === 'string' && !Number.isNaN(Date.parse(item.markedAt)) ? item.markedAt : null;
        result.push({ email, markedAt, active: item.active === true && markedAt !== null });
    }
    return result;
}

/** Mematikan tanda yang sudah lebih dari 5 jam sejak terakhir ditandai. */
function expire(accounts: GoogleAccount[], now: number): { accounts: GoogleAccount[]; changed: boolean } {
    let changed = false;
    const next = accounts.map((account) => {
        if (!account.active || account.markedAt === null) return account;
        if (now - Date.parse(account.markedAt) < MARK_TTL_MS) return account;
        changed = true;
        return { ...account, active: false };
    });
    return { accounts: next, changed };
}

async function readText(): Promise<string | null> {
    try {
        return await readFile(fileOf(), 'utf8');
    } catch (err: unknown) {
        if (isNotFound(err)) return null;
        throw err;
    }
}

async function write(accounts: GoogleAccount[]): Promise<void> {
    const target = fileOf();
    const temp = `${target}.tmp`;
    await writeFile(temp, `${JSON.stringify({ accounts }, null, 2)}\n`, 'utf8');
    await rename(temp, target);
}

async function load(): Promise<GoogleAccount[]> {
    const text = await readText();
    const parsed = text === null ? [] : parse(text);
    const { accounts, changed } = expire(parsed, Date.now());
    if (changed) await write(accounts);
    return accounts;
}

export async function listAccounts(): Promise<GoogleAccount[]> {
    return load();
}

export async function addAccount(raw: string): Promise<GoogleAccount[]> {
    const email = normalizeEmail(raw);
    if (!email) throw new HttpError(400, 'Email wajib diisi.');
    if (!isEmail(email)) throw new HttpError(400, 'Format email tidak valid.');
    const accounts = await load();
    if (accounts.some((account) => account.email === email)) {
        throw new HttpError(409, 'Email sudah ada di daftar.');
    }
    if (accounts.length >= MAX_ACCOUNTS) {
        throw new HttpError(400, `Daftar penuh (maksimal ${MAX_ACCOUNTS} email).`);
    }
    const next: GoogleAccount[] = [...accounts, { email, markedAt: null, active: false }];
    await write(next);
    return next;
}

export async function removeAccount(raw: string): Promise<GoogleAccount[]> {
    const email = normalizeEmail(raw);
    const accounts = await load();
    if (!accounts.some((account) => account.email === email)) {
        throw new HttpError(404, 'Email tidak ada di daftar.');
    }
    const next = accounts.filter((account) => account.email !== email);
    await write(next);
    return next;
}

export async function markAccount(raw: string, marked: boolean): Promise<GoogleAccount[]> {
    const email = normalizeEmail(raw);
    const accounts = await load();
    if (!accounts.some((account) => account.email === email)) {
        throw new HttpError(404, 'Email tidak ada di daftar.');
    }
    const now = new Date().toISOString();
    const next = accounts.map((account) => {
        if (account.email !== email) return account;
        return marked ? { ...account, markedAt: now, active: true } : { ...account, active: false };
    });
    await write(next);
    return next;
}

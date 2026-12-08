// Khusus server: tugas utama disimpan di tasks.json di akar repo.
// Berkas lama bot-tasks/<idTab>.json tetap terbaca (dipakai bila route dipanggil tanpa repoId).
import { randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { HttpError } from './response';
import { resolveInside } from './safePath';
import {
    isTaskPriority,
    isTaskStatus,
    MAX_DESCRIPTION,
    MAX_NOTE,
    MAX_TASKS,
    MAX_TITLE,
    type TaskItem,
} from './taskTypes';

const TASKS_DIR = path.join(process.cwd(), 'bot-tasks');
const REPO_TASKS_FILE = 'tasks.json';
const TAB_ID_REGEX = /^p-[a-z0-9]{1,16}$/;
const TASK_ID_REGEX = /^t-[a-z0-9]{1,16}$/;

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const isNotFound = (e: unknown): boolean =>
    typeof e === 'object' && e !== null && 'code' in e && e.code === 'ENOENT';

export const newTaskId = (): string => `t-${randomBytes(4).toString('hex')}`;

/** Id tab dipakai sebagai nama berkas, jadi harus sesuai pola id tab. */
export function assertTabId(value: unknown): string {
    if (typeof value !== 'string' || !TAB_ID_REGEX.test(value)) {
        throw new HttpError(400, 'Id tab tidak valid');
    }
    return value;
}

const fileFor = (tabId: string): string => path.join(TASKS_DIR, `${tabId}.json`);

const repoFileFor = (repoDir: string): string => resolveInside(repoDir, REPO_TASKS_FILE);

/** Urutan dan indentasi tetap, diakhiri baris baru, supaya diff git kecil. */
const serialize = (tasks: TaskItem[]): string => `${JSON.stringify(tasks, null, 2)}\n`;

function sanitize(raw: unknown): TaskItem[] {
    if (!Array.isArray(raw)) return [];
    const out: TaskItem[] = [];
    const ids = new Set<string>();
    for (const item of raw.slice(0, MAX_TASKS)) {
        if (!isRecord(item)) continue;
        const { id, title, description, note, status, priority, createdAt } = item;
        if (typeof id !== 'string' || !TASK_ID_REGEX.test(id) || ids.has(id)) continue;
        if (typeof title !== 'string' || !title.trim()) continue;
        ids.add(id);
        out.push({
            id,
            title: title.trim().slice(0, MAX_TITLE),
            description: typeof description === 'string' ? description.slice(0, MAX_DESCRIPTION) : '',
            note: typeof note === 'string' ? note.slice(0, MAX_NOTE) : '',
            status: isTaskStatus(status) ? status : 'belum',
            priority: isTaskPriority(priority) ? priority : 'sedang',
            createdAt: typeof createdAt === 'string' ? createdAt : '',
        });
    }
    return out;
}

function parse(text: string, brokenMessage: string): TaskItem[] {
    if (!text.trim()) return [];
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        throw new HttpError(500, brokenMessage);
    }
    return sanitize(raw);
}

// ---- Jalur lama: satu berkas per tab project ----

export async function readTasks(tabId: string): Promise<TaskItem[]> {
    let text: string;
    try {
        text = await fs.readFile(fileFor(tabId), 'utf-8');
    } catch (e: unknown) {
        if (isNotFound(e)) return [];
        throw e;
    }
    return parse(text, `Berkas bot-tasks/${tabId}.json rusak. Perbaiki atau hapus berkas itu.`);
}

export async function writeTasks(tabId: string, tasks: TaskItem[]): Promise<void> {
    await fs.mkdir(TASKS_DIR, { recursive: true });
    await fs.writeFile(fileFor(tabId), serialize(tasks), 'utf-8');
}

// ---- Jalur utama: tasks.json di akar repo ----

/** Folder repo harus sudah ada; bot tidak membuat folder repo yang salah path. */
export async function assertRepoDir(dir: string): Promise<void> {
    try {
        const stat = await fs.stat(dir);
        if (stat.isDirectory()) return;
    } catch (e: unknown) {
        if (!isNotFound(e)) throw e;
    }
    throw new HttpError(404, `Folder repo tidak ditemukan: ${dir}. Periksa path repo di Pengaturan.`);
}

/**
 * Baca tasks.json repo. Bila berkas belum ada dan `legacyTabId` diberikan,
 * pakai tugas lama dari bot-tasks/<idTab>.json (tersimpan ke repo saat tulis pertama).
 */
export async function readRepoTasks(repoDir: string, legacyTabId?: string): Promise<TaskItem[]> {
    let text: string;
    try {
        text = await fs.readFile(repoFileFor(repoDir), 'utf-8');
    } catch (e: unknown) {
        if (isNotFound(e)) return legacyTabId ? readTasks(legacyTabId) : [];
        throw e;
    }
    return parse(
        text,
        'Berkas tasks.json di repo rusak (mungkin sisa konflik git). Perbaiki atau hapus berkas itu.',
    );
}

export async function writeRepoTasks(repoDir: string, tasks: TaskItem[]): Promise<void> {
    await fs.writeFile(repoFileFor(repoDir), serialize(tasks), 'utf-8');
}

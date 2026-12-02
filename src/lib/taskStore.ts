// Khusus server: tugas disimpan per tab project di bot-tasks/<idTab>.json.
import { randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { HttpError } from './response';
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
const TAB_ID_REGEX = /^p-[a-z0-9]{1,16}$/;
const TASK_ID_REGEX = /^t-[a-z0-9]{1,16}$/;

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

export const newTaskId = (): string => `t-${randomBytes(4).toString('hex')}`;

/** Id tab dipakai sebagai nama berkas, jadi harus sesuai pola id tab. */
export function assertTabId(value: unknown): string {
    if (typeof value !== 'string' || !TAB_ID_REGEX.test(value)) {
        throw new HttpError(400, 'Id tab tidak valid');
    }
    return value;
}

const fileFor = (tabId: string): string => path.join(TASKS_DIR, `${tabId}.json`);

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

export async function readTasks(tabId: string): Promise<TaskItem[]> {
    let text: string;
    try {
        text = await fs.readFile(fileFor(tabId), 'utf-8');
    } catch (e: unknown) {
        if (typeof e === 'object' && e !== null && 'code' in e && e.code === 'ENOENT') return [];
        throw e;
    }
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        throw new HttpError(500, `Berkas bot-tasks/${tabId}.json rusak. Perbaiki atau hapus berkas itu.`);
    }
    return sanitize(raw);
}

export async function writeTasks(tabId: string, tasks: TaskItem[]): Promise<void> {
    await fs.mkdir(TASKS_DIR, { recursive: true });
    await fs.writeFile(fileFor(tabId), JSON.stringify(tasks, null, 2), 'utf-8');
}

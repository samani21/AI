import type { ApiResponse } from './types';

export const TASK_STATUSES = ['belum', 'dikerjakan', 'selesai'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['rendah', 'sedang', 'tinggi'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
    belum: 'Belum',
    dikerjakan: 'Dikerjakan',
    selesai: 'Selesai',
};

export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
    rendah: 'Rendah',
    sedang: 'Sedang',
    tinggi: 'Tinggi',
};

export const MAX_TASKS = 500;
export const MAX_TITLE = 200;
export const MAX_DESCRIPTION = 1000;
export const MAX_NOTE = 1000;

export interface TaskItem {
    id: string;
    title: string;
    description: string;
    /** Catatan bebas, misalnya berkas yang perlu dikirim. Boleh kosong. */
    note: string;
    status: TaskStatus;
    priority: TaskPriority;
    /** Waktu dibuat, format ISO. */
    createdAt: string;
}

/** Hasil baca satu baris tugas dari teks yang ditempel. */
export interface TaskDraft {
    title: string;
    description: string;
    note: string;
    priority: TaskPriority;
}

export interface TasksResponse extends ApiResponse {
    tasks?: TaskItem[];
    added?: number;
    skipped?: number;
}

export const isTaskStatus = (v: unknown): v is TaskStatus =>
    typeof v === 'string' && (TASK_STATUSES as readonly string[]).includes(v);

export const isTaskPriority = (v: unknown): v is TaskPriority =>
    typeof v === 'string' && (TASK_PRIORITIES as readonly string[]).includes(v);

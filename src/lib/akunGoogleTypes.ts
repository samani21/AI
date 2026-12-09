import type { ApiResponse } from './types';

/** Satu akun Google di daftar. `markedAt` = waktu terakhir ditandai (ISO), tetap tersimpan walau tanda sudah nonaktif. */
export interface GoogleAccount {
    email: string;
    markedAt: string | null;
    active: boolean;
}

export interface AkunGoogleResponse extends ApiResponse {
    accounts?: GoogleAccount[];
}

/** Tanda otomatis nonaktif 5 jam setelah terakhir ditandai. */
export const MARK_TTL_MS = 5 * 60 * 60 * 1000;
export const MAX_ACCOUNTS = 200;
export const MAX_EMAIL_LENGTH = 254;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
    return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
    return value.length <= MAX_EMAIL_LENGTH && EMAIL_REGEX.test(value);
}

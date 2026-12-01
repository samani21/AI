import type { ApiResponse } from './types';

/** Nama target prompt: id repo huruf besar (mis. "FE", "API-UTAMA") atau target khusus (mis. "CANVAS"). */
export type PromptTarget = string;

/** Target yang selalu ditawarkan walaupun bukan repo. */
export const SPECIAL_TARGETS: readonly PromptTarget[] = ['CANVAS'];

const TARGET_REGEX = /^[A-Z][A-Z0-9-]{0,23}$/;
/** "ALL" dipakai tombol "Salin semua", jadi tidak boleh jadi nama target. */
const RESERVED_TARGETS: readonly string[] = ['ALL'];

export const toTarget = (id: string): PromptTarget => id.trim().toUpperCase();

export const isTargetName = (v: string): boolean => TARGET_REGEX.test(v) && !RESERVED_TARGETS.includes(v);

export type OpKind =
    | 'ganti-bagian'
    | 'ganti-butir'
    | 'hapus-butir'
    | 'sisip-awal'
    | 'sisip-akhir'
    | 'sisip-setelah-butir'
    | 'ganti-teks'
    | 'hapus-teks'
    | 'manual';

export type OpStatus = 'siap' | 'sudah-ada' | 'tidak-ditemukan' | 'ambigu' | 'manual';

export interface PromptOp {
    index: number;
    target: PromptTarget;
    /** id bagian huruf kecil: "0", "4", "9b", "10c", "changelog" */
    section: string;
    kind: OpKind;
    key?: string;
    replacement: string;
    raw: string;
}

export interface OpResult {
    op: PromptOp;
    status: OpStatus;
    detail: string;
}

export interface ChangeSummary {
    target: PromptTarget;
    section: string;
    removed: string[];
    added: string[];
}

export interface SectionInfo {
    id: string;
    title: string;
    chars: number;
}

export interface PromptState {
    exists: boolean;
    /** Semua target yang ditampilkan: yang ada di file, repo project aktif, dan target khusus. */
    targets: PromptTarget[];
    /** Isi prompt per target ('' bila belum diimpor). */
    docs: Record<PromptTarget, string>;
    sections: Record<PromptTarget, SectionInfo[]>;
    versions: Record<PromptTarget, string>;
}

export interface PromptStateResponse extends ApiResponse {
    state?: PromptState;
}

export interface PromptUpdateResponse extends ApiResponse {
    results?: OpResult[];
    changes?: ChangeSummary[];
    applied?: boolean;
    appliedCount?: number;
    backupFile?: string | null;
    state?: PromptState;
}

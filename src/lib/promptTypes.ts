import type { ApiResponse } from './types';

export type PromptTarget = 'FE' | 'BE' | 'CANVAS';
export const PROMPT_TARGETS: readonly PromptTarget[] = ['FE', 'BE', 'CANVAS'];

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
    fe: string;
    be: string;
    canvas: string;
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
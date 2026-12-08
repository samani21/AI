import type { ApiResponse } from './types';

export type TerminalStatus = 'berjalan' | 'selesai' | 'gagal' | 'ditolak';

/** Respons POST /api/terminal. Perintah yang gagal dijalankan tetap success: true dengan passed: false. */
export interface TerminalResponse extends ApiResponse {
    passed?: boolean;
    exitCode?: number | null;
    timedOut?: boolean;
    durationMs?: number;
    log?: string;
    /** True bila perintah baru boleh jalan setelah pengguna mengonfirmasi (kode 409). */
    needsConfirm?: boolean;
    confirmReason?: string;
}

/** Satu baris riwayat di halaman Terminal (hanya di memori browser). */
export interface TerminalEntry {
    id: number;
    repoId: string;
    command: string;
    status: TerminalStatus;
    log: string;
    exitCode: number | null;
    durationMs: number | null;
    timedOut: boolean;
}

/**
 * Aksi tombol di halaman Terminal (commit, push, build). Murni (tanpa Node API): dipakai client untuk
 * pratinjau dan server sebagai penjaga sebenarnya. Aksi ini tidak lewat isian perintah bebas,
 * jadi aturan di `terminalCommand.ts` tidak dilonggarkan.
 */
export type TerminalAction = 'run' | 'commit' | 'push' | 'build';

/** Satu permintaan ke POST /api/terminal. `command` dipakai server hanya untuk aksi `run`; selain itu hanya label riwayat. */
export interface TerminalJob {
    action: TerminalAction;
    command: string;
    message?: string;
}

export const COMMIT_MESSAGE_MAX = 200;
export const BUILD_COMMAND = 'npm run build';
export const PUSH_COMMAND = 'git push origin main';

export const BUILD_CONFIRM_REASON =
    'npm run build menimpa folder .next milik repo. Bila server dev repo ini sedang berjalan (termasuk bot ini sendiri), hentikan dulu atau tampilannya bisa rusak sampai dijalankan ulang. Build bisa memakan waktu sampai 5 menit.';
export const PUSH_CONFIRM_REASON =
    'Ini mengirim commit lokal cabang main ke remote origin. Pastikan commit sudah benar, karena push tidak bisa dibatalkan dari halaman ini.';

/** Berkas rahasia tidak ikut di-stage walau belum ada di .gitignore. */
export const COMMIT_ADD_ARGS: readonly string[] = [
    'add',
    '-A',
    '--',
    '.',
    ':(exclude,glob)**/.env',
    ':(exclude,glob)**/.env.local',
    ':(exclude,glob)**/.env.*.local',
    ':(exclude,glob)**/.env.production',
    ':(exclude,glob)**/.env.development',
    ':(exclude)bot-databases',
    ':(exclude)bot-config.json',
    ':(exclude)bot-projects.json',
];

export const PUSH_ARGS: readonly string[] = ['push', 'origin', 'main'];

export const commitArgs = (message: string): string[] => ['commit', '-m', message];

/** Tanpa `action` dianggap `run` (perilaku lama). Nilai tidak dikenal dikembalikan null. */
export function parseAction(raw: unknown): TerminalAction | null {
    if (raw === undefined || raw === null || raw === '') return 'run';
    if (raw === 'run' || raw === 'commit' || raw === 'push' || raw === 'build') return raw;
    return null;
}

export type CommitMessageCheck = { ok: true; message: string } | { ok: false; reason: string };

function hasControlChar(text: string): boolean {
    for (const ch of text) {
        const code = ch.charCodeAt(0);
        if (code < 32 || code === 127) return true;
    }
    return false;
}

export function validateCommitMessage(raw: string): CommitMessageCheck {
    const message = raw.trim();
    if (!message) return { ok: false, reason: 'Tulis pesan commit dulu.' };
    if (/[\r\n]/.test(message)) return { ok: false, reason: 'Pesan commit satu baris saja.' };
    if (hasControlChar(message)) return { ok: false, reason: 'Pesan commit berisi karakter kontrol yang tidak diizinkan.' };
    if (message.length > COMMIT_MESSAGE_MAX) {
        return { ok: false, reason: `Pesan commit terlalu panjang (maksimal ${COMMIT_MESSAGE_MAX} karakter).` };
    }
    return { ok: true, message };
}

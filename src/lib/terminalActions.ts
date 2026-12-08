/**
 * Aksi tombol di halaman Terminal (add, commit, push, build, pm2-restart). Murni (tanpa Node API): dipakai client untuk
 * pratinjau dan server sebagai penjaga sebenarnya. Aksi ini tidak lewat isian perintah bebas,
 * jadi aturan di `terminalCommand.ts` tidak dilonggarkan.
 */
export type TerminalAction = 'run' | 'add' | 'commit' | 'push' | 'build' | 'pm2-restart';

/** Satu permintaan ke POST /api/terminal. `command` dipakai server hanya untuk aksi `run`; selain itu hanya label riwayat. */
export interface TerminalJob {
    action: TerminalAction;
    command: string;
    message?: string;
    /** Nama proses PM2, hanya untuk aksi `pm2-restart`. */
    processName?: string;
}

export const COMMIT_MESSAGE_MAX = 200;
export const BUILD_COMMAND = 'npm run build';
export const PUSH_COMMAND = 'git push origin main';
export const ADD_COMMAND = 'git add .';

export const PM2_DEFAULT_PROCESS = 'usahaku-v2-staging';
export const PM2_NAME_MAX = 100;

export const BUILD_CONFIRM_REASON =
    'npm run build menimpa folder .next milik repo. Bila server dev repo ini sedang berjalan (termasuk bot ini sendiri), hentikan dulu atau tampilannya bisa rusak sampai dijalankan ulang. Build bisa memakan waktu sampai 5 menit.';
export const PUSH_CONFIRM_REASON =
    'Ini mengirim commit lokal cabang main ke remote origin. Pastikan commit sudah benar, karena push tidak bisa dibatalkan dari halaman ini.';
export const PM2_RESTART_CONFIRM_REASON =
    'Proses PM2 ini akan dihentikan lalu dijalankan ulang, jadi aplikasinya tidak bisa diakses beberapa detik. Bila nama ini adalah proses bot sendiri, halaman ini akan kehilangan koneksi dan hasilnya tidak tampil.';

/** Berkas rahasia berpola glob: tidak ikut di-stage walau belum ada di .gitignore. */
const SECRET_EXCLUDE_GLOBS: readonly string[] = [
    ':(exclude,glob)**/.env',
    ':(exclude,glob)**/.env.local',
    ':(exclude,glob)**/.env.*.local',
    ':(exclude,glob)**/.env.production',
    ':(exclude,glob)**/.env.development',
];

/**
 * Jalur rahasia bot yang ditulis apa adanya. Bila jalur ini sudah ada di .gitignore, git menolak `add`
 * (kode keluar 1, "paths are ignored"), jadi server hanya mengecualikan yang BELUM di-ignore.
 */
export const SECRET_EXCLUDE_PATHS: readonly string[] = ['bot-databases', 'bot-config.json', 'bot-projects.json'];

/** Menyembunyikan peringatan CRLF dan hint .gitignore dari log (tidak mengubah perilaku git). */
export const GIT_QUIET_ARGS: readonly string[] = ['-c', 'core.safecrlf=false', '-c', 'advice.addIgnoredFile=false'];

/** `all` = `git add -A` (dipakai Commit), `dot` = `git add .` (tombol sendiri). */
export type AddMode = 'all' | 'dot';

/** Susun argumen git add. `unignoredPaths` adalah jalur rahasia yang belum ada di .gitignore. */
export function addArgs(mode: AddMode, unignoredPaths: readonly string[]): string[] {
    return [
        ...GIT_QUIET_ARGS,
        'add',
        ...(mode === 'all' ? ['-A'] : []),
        '--',
        '.',
        ...SECRET_EXCLUDE_GLOBS,
        ...unignoredPaths.map((p) => `:(exclude)${p}`),
    ];
};

/** Pengecualian penuh (semua jalur rahasia), dipertahankan untuk pemakai lama. */
export const COMMIT_ADD_ARGS: readonly string[] = addArgs('all', SECRET_EXCLUDE_PATHS);

export const PUSH_ARGS: readonly string[] = ['push', 'origin', 'main'];

export const commitArgs = (message: string): string[] => [...GIT_QUIET_ARGS, 'commit', '-m', message];

/** Perintah restart PM2. Hanya dipanggil dengan nama yang sudah lolos `validatePm2Name`. */
export const pm2RestartCommand = (name: string): string => `pm2 restart ${name}`;

/** Tanpa `action` dianggap `run` (perilaku lama). Nilai tidak dikenal dikembalikan null. */
export function parseAction(raw: unknown): TerminalAction | null {
    if (raw === undefined || raw === null || raw === '') return 'run';
    if (
        raw === 'run' ||
        raw === 'add' ||
        raw === 'commit' ||
        raw === 'push' ||
        raw === 'build' ||
        raw === 'pm2-restart'
    ) {
        return raw;
    }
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

export type Pm2NameCheck = { ok: true; name: string } | { ok: false; reason: string };

/**
 * Nama proses PM2: huruf, angka, titik, garis bawah, tanda hubung, diawali huruf atau angka (bukan opsi `-x`).
 * Karena isinya dibatasi ketat, nama aman ditulis ke baris perintah shell. `all` ditolak.
 */
const PM2_NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function validatePm2Name(raw: string): Pm2NameCheck {
    const name = raw.trim();
    if (!name) return { ok: false, reason: 'Tulis nama proses PM2 dulu.' };
    if (name.length > PM2_NAME_MAX) {
        return { ok: false, reason: `Nama proses terlalu panjang (maksimal ${PM2_NAME_MAX} karakter).` };
    }
    if (!PM2_NAME_REGEX.test(name)) {
        return {
            ok: false,
            reason: 'Nama proses hanya boleh huruf, angka, titik, garis bawah, dan tanda hubung, diawali huruf atau angka.',
        };
    }
    if (name.toLowerCase() === 'all') {
        return { ok: false, reason: 'Nama all tidak diizinkan karena me-restart semua proses PM2.' };
    }
    return { ok: true, name };
}

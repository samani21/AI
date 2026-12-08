/**
 * Aksi tombol di halaman Terminal (add, commit, push, pull, build, pm2-restart, artisan-cache). Murni (tanpa Node API): dipakai client untuk
 * pratinjau dan server sebagai penjaga sebenarnya. Aksi ini tidak lewat isian perintah bebas,
 * jadi aturan di `terminalCommand.ts` tidak dilonggarkan.
 */
export type TerminalAction =
    | 'run'
    | 'add'
    | 'commit'
    | 'push'
    | 'pull'
    | 'build'
    | 'pm2-restart'
    | 'artisan-cache';

/** Satu permintaan ke POST /api/terminal. `command` dipakai server hanya untuk aksi `run`; selain itu hanya label riwayat. */
export interface TerminalJob {
    action: TerminalAction;
    command: string;
    message?: string;
    /** Nama proses PM2, hanya untuk aksi `pm2-restart`. */
    processName?: string;
    /** Nama cabang remote, hanya untuk aksi `push` dan `pull`. */
    branch?: string;
}

export const COMMIT_MESSAGE_MAX = 200;
export const BUILD_COMMAND = 'npm run build';
export const ADD_COMMAND = 'git add .';

export const DEFAULT_BRANCH = 'main';
export const BRANCH_NAME_MAX = 100;

export const PM2_DEFAULT_PROCESS = 'usahaku-v2-staging';
export const PM2_NAME_MAX = 100;

/** Empat perintah cache Laravel, tetap di sini (bukan dari client) dan dijalankan berurutan oleh aksi `artisan-cache`. */
export const ARTISAN_CACHE_COMMANDS: readonly string[] = [
    'php artisan optimize:clear',
    'php artisan config:cache',
    'php artisan route:cache',
    'php artisan view:cache',
];
export const ARTISAN_CACHE_LABEL = 'php artisan optimize:clear, config:cache, route:cache, view:cache';

export const BUILD_CONFIRM_REASON =
    'npm run build menimpa folder .next milik repo. Bila server dev repo ini sedang berjalan (termasuk bot ini sendiri), hentikan dulu atau tampilannya bisa rusak sampai dijalankan ulang. Build bisa memakan waktu sampai 5 menit.';
export const PM2_RESTART_CONFIRM_REASON =
    'Proses PM2 ini akan dihentikan lalu dijalankan ulang, jadi aplikasinya tidak bisa diakses beberapa detik. Bila nama ini adalah proses bot sendiri, halaman ini akan kehilangan koneksi dan hasilnya tidak tampil.';
export const ARTISAN_CACHE_CONFIRM_REASON =
    'Ini menjalankan empat perintah php artisan berurutan: optimize:clear, config:cache, route:cache, lalu view:cache. Cache config, route, dan view repo ini dihapus lalu dibangun ulang, dan proses berhenti di perintah pertama yang gagal. Setelah config:cache, perubahan .env baru terbaca bila cache dibangun ulang lagi.';

export const pushConfirmReason = (branch: string): string =>
    `Ini mengirim commit lokal ke remote origin cabang ${branch}. Pastikan commit dan nama cabang sudah benar, karena push tidak bisa dibatalkan dari halaman ini.`;
export const pullConfirmReason = (branch: string): string =>
    `Ini mengambil commit dari remote origin cabang ${branch} lalu menggabungkannya ke cabang yang sedang aktif di repo ini, hanya bila bisa digabung lurus (fast-forward). Berkas di folder repo bisa berubah, jadi simpan atau commit dulu perubahan lokal yang belum aman.`;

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

export const pushArgs = (branch: string): string[] => ['push', 'origin', branch];
export const pushCommand = (branch: string): string => `git push origin ${branch}`;

/** `--ff-only`: pull tidak membuat commit gabungan dan tidak meninggalkan konflik di repo; gagal bila cabang sudah menyimpang. */
export const pullArgs = (branch: string): string[] => ['pull', '--ff-only', 'origin', branch];
export const pullCommand = (branch: string): string => `git pull --ff-only origin ${branch}`;

/** Dipertahankan untuk pemakai lama: push ke cabang bawaan. */
export const PUSH_ARGS: readonly string[] = pushArgs(DEFAULT_BRANCH);
export const PUSH_COMMAND = pushCommand(DEFAULT_BRANCH);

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
        raw === 'pull' ||
        raw === 'build' ||
        raw === 'pm2-restart' ||
        raw === 'artisan-cache'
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

export type BranchCheck = { ok: true; branch: string } | { ok: false; reason: string };

/**
 * Nama cabang remote: huruf, angka, titik, garis bawah, tanda hubung, dan garis miring (mis. `feature/login`),
 * diawali huruf atau angka (bukan opsi `-x`). Aturan penamaan git yang sering terlewat ikut ditolak:
 * `..`, `//`, `/.`, akhiran `/`, `.`, atau `.lock`.
 */
const BRANCH_REGEX = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

export function validateBranchName(raw: string): BranchCheck {
    const branch = raw.trim();
    if (!branch) return { ok: false, reason: 'Tulis nama cabang dulu.' };
    if (branch.length > BRANCH_NAME_MAX) {
        return { ok: false, reason: `Nama cabang terlalu panjang (maksimal ${BRANCH_NAME_MAX} karakter).` };
    }
    if (!BRANCH_REGEX.test(branch)) {
        return {
            ok: false,
            reason: 'Nama cabang hanya boleh huruf, angka, titik, garis bawah, tanda hubung, dan garis miring, diawali huruf atau angka.',
        };
    }
    if (
        branch.includes('..') ||
        branch.includes('//') ||
        branch.includes('/.') ||
        branch.endsWith('/') ||
        branch.endsWith('.') ||
        branch.endsWith('.lock')
    ) {
        return { ok: false, reason: 'Nama cabang tidak sesuai aturan penamaan git.' };
    }
    return { ok: true, branch };
}

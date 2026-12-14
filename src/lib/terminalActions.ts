/**
 * Aksi tombol di halaman Terminal (add, commit, push, pull, build, pm2-restart, artisan-cache, deploy-laravel, clean-next). Murni (tanpa Node API): dipakai client untuk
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
    | 'artisan-cache'
    | 'deploy-laravel'
    | 'clean-next';

/** Satu permintaan ke POST /api/terminal. `command` dipakai server hanya untuk aksi `run`; selain itu hanya label riwayat. */
export interface TerminalJob {
    action: TerminalAction;
    command: string;
    message?: string;
    /** Nama proses PM2, hanya untuk aksi `pm2-restart`. */
    processName?: string;
    /** Nama cabang remote, hanya untuk aksi `push` dan `pull`. */
    branch?: string;
    /** Perintah build (boleh diawali variabel), hanya untuk aksi `build`. Kosong dibaca `npm run build`. */
    buildCommand?: string;
}

export const COMMIT_MESSAGE_MAX = 200;
export const BUILD_COMMAND = 'npm run build';
export const BUILD_COMMAND_MAX = 300;
export const ADD_COMMAND = 'git add .';

export const DEFAULT_BRANCH = 'main';
export const BRANCH_NAME_MAX = 100;

export const PM2_DEFAULT_PROCESS = 'usahaku-v2-staging';
export const PM2_NAME_MAX = 100;

/** Folder yang dihapus aksi `clean-next`: tetap di sini, tidak pernah dari client. */
export const CLEAN_NEXT_DIR = '.next';
/** Teks untuk riwayat dan dialog konfirmasi. Server menghapus lewat Node, bukan menjalankan perintah ini. */
export const CLEAN_NEXT_LABEL = 'rm -rf .next';

/** Empat perintah cache Laravel, tetap di sini (bukan dari client) dan dijalankan berurutan oleh aksi `artisan-cache`. */
export const ARTISAN_CACHE_COMMANDS: readonly string[] = [
    'php artisan optimize:clear',
    'php artisan config:cache',
    'php artisan route:cache',
    'php artisan view:cache',
];
export const ARTISAN_CACHE_LABEL = 'php artisan optimize:clear, config:cache, route:cache, view:cache';

/**
 * Urutan deploy Laravel di VPS untuk aksi `deploy-laravel`, tetap di sini (bukan dari client).
 * Semua `sudo` memakai `-n` (tanpa kata sandi): bila sudoers belum mengizinkan, langkah pertama langsung gagal
 * dengan pesan jelas dan tidak menggantung sampai batas waktu. Nama pengguna web dan layanan PHP-FPM ditulis di sini.
 */
export const DEPLOY_LARAVEL_COMMANDS: readonly string[] = [
    'sudo -n -u www-data php artisan migrate --force',
    'sudo -n -u www-data php artisan optimize:clear',
    'sudo -n -u www-data php artisan config:cache',
    'sudo -n -u www-data php artisan route:cache',
    'sudo -n -u www-data php artisan view:cache',
    'sudo -n -u www-data php artisan queue:restart',
    'sudo -n chown -R www-data:www-data storage bootstrap/cache',
    'sudo -n systemctl reload php8.3-fpm',
    'sudo -n -u www-data php artisan migrate:status',
    'sudo -n -u www-data php artisan route:list',
    'sudo -n -u www-data php artisan app:check-production',
];
export const DEPLOY_LARAVEL_LABEL = 'Deploy Laravel (migrate, cache, queue, chown, reload php-fpm, cek production)';

export const buildConfirmReason = (command: string): string =>
    `${command} akan dijalankan di folder repo ini dan bisa menimpa hasil build (misalnya folder .next). Bila server dev repo ini sedang berjalan (termasuk bot ini sendiri), hentikan dulu atau tampilannya bisa rusak sampai dijalankan ulang. Perintah bisa memakan waktu sampai 5 menit.`;
export const BUILD_CONFIRM_REASON = buildConfirmReason(BUILD_COMMAND);
export const PM2_RESTART_CONFIRM_REASON =
    'Proses PM2 ini akan dihentikan lalu dijalankan ulang, jadi aplikasinya tidak bisa diakses beberapa detik. Bila nama ini adalah proses bot sendiri, halaman ini akan kehilangan koneksi dan hasilnya tidak tampil.';
export const ARTISAN_CACHE_CONFIRM_REASON =
    'Ini menjalankan empat perintah php artisan berurutan: optimize:clear, config:cache, route:cache, lalu view:cache. Cache config, route, dan view repo ini dihapus lalu dibangun ulang, dan proses berhenti di perintah pertama yang gagal. Setelah config:cache, perubahan .env baru terbaca bila cache dibangun ulang lagi.';
export const DEPLOY_LARAVEL_CONFIRM_REASON =
    'Ini menjalankan 11 perintah berurutan di repo ini: migrate --force (mengubah database), optimize:clear, config:cache, route:cache, view:cache, queue:restart, chown storage dan bootstrap/cache ke www-data, reload php8.3-fpm, lalu migrate:status, route:list, dan app:check-production. Semua lewat sudo -n, jadi gagal cepat bila sudo meminta kata sandi, dan berhenti di perintah pertama yang gagal. Migrasi yang sudah jalan tidak dibatalkan otomatis bila langkah sesudahnya gagal.';
export const CLEAN_NEXT_CONFIRM_REASON =
    'Folder .next di repo ini akan dihapus beserta seluruh isinya (hasil build dan cache Next.js). Bila server dev atau production repo ini sedang berjalan (termasuk bot ini sendiri), hentikan dulu atau tampilannya bisa rusak sampai build atau dev dijalankan ulang. Folder dibuat lagi otomatis oleh build berikutnya.';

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
        raw === 'artisan-cache' ||
        raw === 'deploy-laravel' ||
        raw === 'clean-next'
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

/**
 * Hasil pemeriksaan perintah build.
 * `command` = bagian yang dijalankan (tanpa variabel), `env` = variabel yang dipasang ke proses,
 * `display` = teks lengkap (variabel + perintah) untuk pratinjau, konfirmasi, dan riwayat.
 */
export interface BuildCommandOk {
    ok: true;
    command: string;
    env: Record<string, string>;
    display: string;
}
export type BuildCommandCheck = BuildCommandOk | { ok: false; reason: string };

/** Tiap kata hanya huruf, angka, dan : @ . / = _ -, jadi aman ditulis ke baris perintah shell. */
const BUILD_TOKEN_REGEX = /^[\w:@./=-]+$/;
const BUILD_SECRET_TOKEN = /\.env|bot-config|bot-projects|bot-databases|id_rsa|\.pem\b|\.key\b/i;
const BUILD_OUTSIDE_REPO = /(?:^|[=/])\.\.(?:\/|$)|^(?:\/|[a-zA-Z]:\/)|=(?:\/|[a-zA-Z]:\/)/;
const BUILD_URL_TOKEN = /:\/\/|^git\+|^github:/i;
const BUILD_LONG_RUNNING = /(?:^|[:-])(?:dev|serve|start|watch|watchall|preview|storybook)(?:$|[:-])/i;

/** Variabel di depan perintah, mis. `NODE_ENV=production`. Hanya nama di daftar ini yang boleh. */
const ENV_ASSIGN_REGEX = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/;
const ENV_NAME_ALLOWED = /^(?:NEXT_PUBLIC_[A-Z0-9_]+|NEXT_TELEMETRY_DISABLED|NODE_ENV)$/;
const ENV_VALUE_REGEX = /^[\w:@./-]{1,200}$/;
const NODE_ENV_VALUES: readonly string[] = ['production', 'development', 'test'];
const MAX_BUILD_ENV = 5;

/** Skrip pendek `pnpm build` atau `pnpm build:staging`; subperintah pnpm lain (install, add, dlx) tidak lolos. */
const PNPM_BUILD_SHORTHAND = /^build(?:[:-][\w:-]+)?$/;

const BUILD_FORMAT_REASON =
    'Perintah build hanya boleh npm run <skrip>, pnpm run <skrip>, pnpm build, composer run <skrip>, atau npx next build, dan boleh diawali variabel NODE_ENV, NEXT_TELEMETRY_DISABLED, atau NEXT_PUBLIC_*.';

const buildFail = (reason: string): BuildCommandCheck => ({ ok: false, reason });

/**
 * Perintah build yang boleh: `npm run <skrip>`, `pnpm run <skrip>`, `pnpm build`, `composer run <skrip>` (atau `run-script`),
 * dan `npx next build`, masing-masing boleh diikuti argumen dan diawali variabel dari daftar di atas.
 * Tanpa metakarakter shell, tanpa skrip server atau watch, tanpa berkas rahasia, path luar repo, atau URL.
 * Kosong ditangani pemanggil (server membacanya `npm run build`).
 */
export function validateBuildCommand(raw: string): BuildCommandCheck {
    if (/[\r\n]/.test(raw)) return buildFail('Perintah build satu baris saja.');
    const text = raw.trim().replace(/\s+/g, ' ');
    if (!text) return buildFail('Tulis perintah build dulu.');
    if (text.length > BUILD_COMMAND_MAX) {
        return buildFail(`Perintah build terlalu panjang (maksimal ${BUILD_COMMAND_MAX} karakter).`);
    }

    const tokens = text.split(' ');
    if (!tokens.every((t) => BUILD_TOKEN_REGEX.test(t))) {
        return buildFail('Perintah build tidak boleh memakai &&, ;, |, >, kutip, atau karakter khusus lain.');
    }

    // Variabel di depan: dipisah dari perintah dan nanti dipasang lewat opsi proses, bukan ditulis ke shell.
    const env: Record<string, string> = {};
    let index = 0;
    while (index < tokens.length) {
        const match = ENV_ASSIGN_REGEX.exec(tokens[index]);
        if (!match) break;
        const name = match[1];
        const value = match[2];
        if (!ENV_NAME_ALLOWED.test(name)) {
            return buildFail(`Variabel ${name} tidak diizinkan di perintah build. Yang boleh: NODE_ENV, NEXT_TELEMETRY_DISABLED, dan NEXT_PUBLIC_*.`);
        }
        if (Object.keys(env).includes(name)) return buildFail(`Variabel ${name} ditulis dua kali.`);
        if (!ENV_VALUE_REGEX.test(value)) {
            return buildFail(`Nilai variabel ${name} harus diisi dan hanya huruf, angka, dan tanda _ : @ . / -.`);
        }
        if (BUILD_SECRET_TOKEN.test(value)) return buildFail(`Nilai variabel ${name} menunjuk berkas rahasia, jadi ditolak.`);
        if (name === 'NODE_ENV' && !NODE_ENV_VALUES.includes(value)) {
            return buildFail('NODE_ENV hanya boleh production, development, atau test.');
        }
        env[name] = value;
        index += 1;
        if (Object.keys(env).length > MAX_BUILD_ENV) {
            return buildFail(`Variabel di depan perintah maksimal ${MAX_BUILD_ENV}.`);
        }
    }

    const rest = tokens.slice(index);
    if (rest.length === 0) return buildFail('Tulis perintah build setelah variabel, misalnya pnpm build.');

    const [tool, sub = '', target = ''] = rest;
    const viaRunner =
        ((tool === 'npm' || tool === 'pnpm') && sub === 'run') ||
        (tool === 'composer' && (sub === 'run' || sub === 'run-script'));
    const viaPnpmShort = tool === 'pnpm' && PNPM_BUILD_SHORTHAND.test(sub);
    const viaNext = tool === 'npx' && sub === 'next' && target === 'build';
    if (!viaRunner && !viaPnpmShort && !viaNext) return buildFail(BUILD_FORMAT_REASON);
    if (viaRunner && (!target || target.startsWith('-'))) {
        return buildFail('Tulis nama skrip setelah run, misalnya npm run build.');
    }

    for (const token of rest.slice(1)) {
        if (BUILD_SECRET_TOKEN.test(token)) return buildFail(`"${token}" menunjuk berkas rahasia, jadi ditolak.`);
        if (BUILD_OUTSIDE_REPO.test(token)) return buildFail(`"${token}" menunjuk ke luar folder repo, jadi ditolak.`);
        if (BUILD_URL_TOKEN.test(token)) return buildFail(`"${token}" berupa alamat luar, jadi ditolak.`);
        if (BUILD_LONG_RUNNING.test(token)) {
            return buildFail(`"${token}" berjalan terus (server atau watch), jadi tidak bisa dijalankan di sini.`);
        }
    }

    const command = rest.join(' ');
    const display = [...Object.entries(env).map(([k, v]) => `${k}=${v}`), command].join(' ');
    return { ok: true, command, env, display };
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

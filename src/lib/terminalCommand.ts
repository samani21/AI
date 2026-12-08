/**
 * Aturan perintah halaman Terminal. Murni (tanpa Node API) supaya dipakai di client untuk pratinjau
 * dan di server sebagai penjaga sebenarnya: server selalu memeriksa ulang.
 */
export type CommandVerdict =
    | { kind: 'ok' }
    | { kind: 'confirm'; reason: string }
    | { kind: 'reject'; reason: string };

export const MAX_COMMAND_LENGTH = 160;

/** Alat yang boleh, argumen tanpa metakarakter shell. */
const COMMAND_REGEX = /^(?:npm|npx|node|git|composer|php artisan|php vendor\/bin\/pint)(?: [\w:@./=-]+)*$/;

const SECRET_TOKEN = /\.env|bot-config|bot-projects|bot-databases|id_rsa|\.pem\b|\.key\b/i;
const OUTSIDE_REPO = /(?:^|[=/])\.\.(?:\/|$)|^(?:\/|[a-zA-Z]:\/)|=(?:\/|[a-zA-Z]:\/)/;
const URL_TOKEN = /:\/\/|^git\+|^github:/i;
const LONG_RUNNING = /(?:^|[:-])(?:dev|serve|start|watch|watchall|preview|storybook)(?:$|[:-])/i;
const BUILD_SCRIPT = /(?:^|[:-])build(?:$|[:-])/i;

const BUILD_REASON =
    'Build ditolak karena bisa menimpa hasil build dan merusak server dev yang sedang berjalan.';
const NPM_DEPS_REASON = 'Perintah ini mengubah dependensi repo (package.json, package-lock.json, dan node_modules).';
const COMPOSER_DEPS_REASON = 'Perintah ini mengubah dependensi repo (composer.json, composer.lock, dan vendor).';
const MIGRATE_REASON =
    'Perintah ini mengubah struktur database yang dipakai repo. Pastikan koneksi di .env mengarah ke database yang benar.';
const SEED_REASON = 'Perintah ini mengisi atau mengubah data di database yang dipakai repo.';
const PINT_REASON =
    'php vendor/bin/pint tanpa --test menulis ulang berkas PHP di repo supaya sesuai gaya kode. Jalankan dulu dengan --test untuk melihat apa yang akan berubah, dan simpan atau commit perubahan lokal yang belum aman.';

const OK: CommandVerdict = { kind: 'ok' };
const reject = (reason: string): CommandVerdict => ({ kind: 'reject', reason });
const confirm = (reason: string): CommandVerdict => ({ kind: 'confirm', reason });

export const normalizeCommand = (raw: string): string => raw.trim().replace(/\s+/g, ' ');

// ---- npm ----
const NPM_READ = new Set(['run', 'run-script', 'test', 't', 'ls', 'list', 'outdated', 'view', 'explain', 'why']);
const NPM_DEPS = new Set([
    'install', 'i', 'add', 'ci', 'update', 'up', 'upgrade', 'uninstall', 'remove', 'rm', 'un', 'dedupe', 'prune',
]);

function npmVerdict(args: string[]): CommandVerdict {
    const [sub = '', ...rest] = args;
    if (args.some((a) => a === '-g' || a === '--global' || a === '--location=global')) {
        return reject('Pemasangan global tidak diizinkan.');
    }
    if (!sub) return OK;
    if (NPM_READ.has(sub)) {
        if ((sub === 'run' || sub === 'run-script') && rest.some((t) => BUILD_SCRIPT.test(t))) {
            return reject(BUILD_REASON);
        }
        return OK;
    }
    if (sub === 'audit') return rest.includes('fix') ? confirm(NPM_DEPS_REASON) : OK;
    if (NPM_DEPS.has(sub)) return confirm(NPM_DEPS_REASON);
    return reject(`npm ${sub} tidak ada di daftar yang diizinkan.`);
}

// ---- npx ----
const NPX_TOOLS = new Set(['tsc', 'eslint', 'prettier', 'vitest', 'jest', 'next']);

function npxVerdict(args: string[]): CommandVerdict {
    const [sub = '', ...rest] = args;
    if (args.includes('-w')) return reject('Mode watch berjalan terus, jadi ditolak.');
    if (!NPX_TOOLS.has(sub)) {
        return reject('npx hanya boleh untuk tsc, eslint, prettier, vitest run, jest, dan next lint.');
    }
    if (sub === 'next' && rest[0] !== 'lint') return reject('npx next hanya boleh dengan lint (build dan dev ditolak).');
    if (sub === 'vitest' && !rest.includes('run')) return reject('npx vitest harus memakai "run" supaya tidak masuk mode watch.');
    return OK;
}

// ---- node ----
function nodeVerdict(args: string[]): CommandVerdict {
    return args.length === 1 && (args[0] === '-v' || args[0] === '--version')
        ? OK
        : reject('node hanya boleh dipakai untuk -v atau --version (menjalankan skrip bebas ditolak).');
}

// ---- git (hanya baca) ----
const GIT_READ = new Set(['status', 'diff', 'log', 'show', 'rev-parse', 'ls-files']);
const GIT_BRANCH_FLAGS = new Set(['--list', '-a', '-r', '-v', '-vv', '--show-current', '--all', '--remotes']);
const GIT_BLOCKED_FLAG =
    /^--(?:output|ext-diff|textconv|no-index|exec-path|open-files-in-pager|upload-pack|receive-pack)(?:=|$)/;

function gitVerdict(args: string[]): CommandVerdict {
    const [sub = '', ...rest] = args;
    if (rest.some((t) => GIT_BLOCKED_FLAG.test(t))) {
        return reject('Opsi git itu menulis berkas atau menjalankan program lain, jadi ditolak.');
    }
    if (GIT_READ.has(sub)) return OK;
    if (sub === 'branch') {
        return rest.every((t) => GIT_BRANCH_FLAGS.has(t))
            ? OK
            : reject('git branch hanya boleh untuk melihat daftar cabang (tanpa membuat atau menghapus).');
    }
    if (sub === 'remote') {
        return rest.length === 0 || (rest.length === 1 && rest[0] === '-v')
            ? OK
            : reject('git remote hanya boleh tanpa argumen atau dengan -v.');
    }
    return reject('git hanya boleh untuk membaca: status, diff, log, show, branch, remote, rev-parse, ls-files.');
}

// ---- composer ----
const COMPOSER_READ = new Set([
    'validate', 'audit', 'test', 'dump-autoload', 'dumpautoload', 'show', 'outdated', 'diagnose',
    'check-platform-reqs', 'run', 'run-script',
]);
const COMPOSER_DEPS = new Set(['install', 'update', 'require', 'remove']);

function composerVerdict(args: string[]): CommandVerdict {
    const sub = args.find((t) => !t.startsWith('-')) ?? '';
    if (!sub || COMPOSER_READ.has(sub)) return OK;
    if (COMPOSER_DEPS.has(sub)) return confirm(COMPOSER_DEPS_REASON);
    return reject(`composer ${sub} tidak ada di daftar yang diizinkan.`);
}

// ---- php artisan ----
const ARTISAN_REJECT =
    /^(?:serve|tinker|down|queue:work|queue:listen|schedule:work|octane(?::[\w-]+)?|reverb:start|horizon(?::[\w-]+)?|pail|migrate:(?:fresh|refresh|reset|rollback)|db:wipe|db:show|db:table|key:generate|jwt:secret|config:show|env:(?:decrypt|encrypt))$/;

function artisanVerdict(args: string[]): CommandVerdict {
    const sub = args.find((t) => !t.startsWith('-')) ?? '';
    if (!sub) return OK;
    if (ARTISAN_REJECT.test(sub)) {
        return reject(
            `php artisan ${sub} ditolak: berjalan terus, bisa menghapus data, atau membuka rahasia.`,
        );
    }
    if (sub === 'migrate') return confirm(MIGRATE_REASON);
    if (sub === 'db:seed') return confirm(SEED_REASON);
    return OK;
}

// ---- php vendor/bin/pint (Laravel Pint, perapi gaya kode) ----
/** Hanya opsi ini yang boleh; opsi lain (mis. --config=, --preset=, --repair) ditolak. Token tanpa tanda minus dianggap path. */
const PINT_FLAGS = new Set(['--test', '--dirty', '-v']);

function pintVerdict(args: string[]): CommandVerdict {
    const bad = args.find((a) => a.startsWith('-') && !PINT_FLAGS.has(a));
    if (bad) {
        return reject(`Opsi pint "${bad}" tidak diizinkan. Yang boleh: --test, --dirty, dan -v, ditambah path di dalam repo.`);
    }
    return args.includes('--test') ? OK : confirm(PINT_REASON);
}

/** Putusan untuk satu baris perintah: boleh, perlu konfirmasi, atau ditolak beserta alasannya. */
export function classifyCommand(raw: string): CommandVerdict {
    if (/[\r\n]/.test(raw)) return reject('Tulis satu perintah saja, tanpa baris baru.');
    const cmd = normalizeCommand(raw);
    if (!cmd) return reject('Ketik perintah dulu.');
    if (cmd.length > MAX_COMMAND_LENGTH) return reject(`Perintah terlalu panjang (maksimal ${MAX_COMMAND_LENGTH} karakter).`);
    if (!COMMAND_REGEX.test(cmd)) {
        return reject('Hanya npm, npx, node, composer, php artisan, php vendor/bin/pint, dan git yang boleh, tanpa tanda &&, ;, |, >, kutip, atau karakter khusus lain.');
    }

    const tokens = cmd.split(' ');
    const isPhp = tokens[0] === 'php';
    // Regex di atas menjamin kata kedua `php` hanya `artisan` atau `vendor/bin/pint`.
    const tool = isPhp ? (tokens[1] === 'artisan' ? 'artisan' : 'pint') : tokens[0];
    const args = tokens.slice(isPhp ? 2 : 1);

    for (const token of args) {
        if (SECRET_TOKEN.test(token)) return reject(`"${token}" menunjuk berkas rahasia, jadi ditolak.`);
        if (OUTSIDE_REPO.test(token)) return reject(`"${token}" menunjuk ke luar folder repo, jadi ditolak.`);
        if (URL_TOKEN.test(token)) return reject(`"${token}" berupa alamat luar, jadi ditolak.`);
    }

    if (tool !== 'git' && tool !== 'node') {
        const running = args.find((t) => LONG_RUNNING.test(t));
        if (running) return reject(`"${running}" berjalan terus (server atau watch), jadi tidak bisa dijalankan di sini.`);
    }

    switch (tool) {
        case 'npm':
            return npmVerdict(args);
        case 'npx':
            return npxVerdict(args);
        case 'node':
            return nodeVerdict(args);
        case 'git':
            return gitVerdict(args);
        case 'composer':
            return composerVerdict(args);
        case 'artisan':
            return artisanVerdict(args);
        case 'pint':
            return pintVerdict(args);
        default:
            return reject('Alat tidak dikenal.');
    }
}

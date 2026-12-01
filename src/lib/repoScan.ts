// Khusus server: pindai struktur tingkat atas sebuah repo untuk menyarankan pengaturan.
// Yang dibaca hanya daftar folder, package.json, dan composer.json. Isi file kode TIDAK dibaca di sini.
import fs from 'fs/promises';
import path from 'path';
import type { RepoRole, RepoScan, RepoStack } from './types';

const IGNORED = new Set([
    'node_modules',
    'vendor',
    'storage',
    '.git',
    '.next',
    'dist',
    'build',
    'coverage',
    '.turbo',
    '.vercel',
    '.bot-uploads',
]);
const NOT_SOURCE = new Set(['docs', 'postman']);
const ENTRY_FILES = ['server.ts', 'middleware.ts', 'index.ts', 'main.ts', 'app.ts'];
const FRONTEND_DEPS = ['next', 'react', 'vue', 'svelte', 'vite', 'nuxt', '@angular/core', 'astro'];
const BACKEND_DEPS = ['fastify', 'express', '@nestjs/core', 'koa', 'hono', 'prisma', '@prisma/client', 'socket.io'];
/** Penanda akar repo; dicari dari path yang diketik naik ke folder induk. */
const ROOT_MARKERS = ['artisan', 'composer.json', 'package.json', '.git'];
const MAX_LEVELS_UP = 10;
const PHP_AUDIT_RULES = ['rule-5', 'rule-6', 'rule-7'];

interface PackageJson {
    name?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
}

interface ComposerJson {
    name?: string;
    require?: Record<string, string>;
    'require-dev'?: Record<string, string>;
}

async function exists(p: string): Promise<boolean> {
    try {
        await fs.access(p);
        return true;
    } catch {
        return false;
    }
}

async function readJson<T>(file: string): Promise<T | null> {
    try {
        return JSON.parse(await fs.readFile(file, 'utf-8')) as T;
    } catch {
        return null;
    }
}

async function runnerPrefix(repoPath: string): Promise<string> {
    if (await exists(path.join(repoPath, 'pnpm-lock.yaml'))) return 'pnpm run';
    if (await exists(path.join(repoPath, 'yarn.lock'))) return 'yarn';
    if (await exists(path.join(repoPath, 'bun.lockb'))) return 'bun run';
    return 'npm run';
}

function guessNodeRole(pkg: PackageJson | null): RepoRole {
    if (!pkg) return 'other';
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    if (deps.some((d) => FRONTEND_DEPS.includes(d))) return 'frontend';
    if (deps.some((d) => BACKEND_DEPS.includes(d))) return 'backend';
    return 'other';
}

async function listDir(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const visible = entries.filter((e) => !e.name.startsWith('.') && !IGNORED.has(e.name));
    return {
        dirs: visible.filter((e) => e.isDirectory()).map((e) => e.name).sort(),
        files: visible.filter((e) => e.isFile()).map((e) => e.name).sort(),
    };
}

async function hasMarker(dir: string): Promise<boolean> {
    for (const marker of ROOT_MARKERS) {
        if (await exists(path.join(dir, marker))) return true;
    }
    return false;
}

/**
 * Path boleh berupa folder repo, subfolder, atau file. Akar repo dicari ke atas (hanya memeriksa
 * keberadaan penanda, tidak membaca isi). File yang diketik dicatat sebagai file fokus.
 */
export async function resolveRepoRoot(input: string): Promise<{ root: string; focusFile: string }> {
    const abs = path.resolve(input);
    let stat: Awaited<ReturnType<typeof fs.stat>>;
    try {
        stat = await fs.stat(abs);
    } catch {
        throw new Error('Path tidak ditemukan atau tidak bisa dibaca.');
    }
    const isFile = stat.isFile();
    if (!isFile && !stat.isDirectory()) throw new Error('Path harus berupa folder atau file.');

    const start = isFile ? path.dirname(abs) : abs;
    if (!isFile && (await hasMarker(start))) return { root: start, focusFile: '' };

    let dir = start;
    for (let i = 0; i < MAX_LEVELS_UP; i++) {
        if (await hasMarker(dir)) {
            const focusFile = isFile ? path.relative(dir, abs).replace(/\\/g, '/') : '';
            return { root: dir, focusFile };
        }
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
    }
    if (isFile) {
        throw new Error('Akar repo tidak ditemukan di atas file itu (butuh artisan, composer.json, package.json, atau .git).');
    }
    return { root: abs, focusFile: '' };
}

const covered = (prefixes: string[], file: string): boolean =>
    prefixes.some((p) => (p.endsWith('/') ? file.startsWith(p) : file === p));

async function nodeCommands(root: string, pkg: PackageJson | null): Promise<string[]> {
    const prefix = await runnerPrefix(root);
    const scripts = pkg?.scripts ?? {};
    const out: string[] = [];
    if (scripts.typecheck) out.push(`${prefix} typecheck`);
    else if (await exists(path.join(root, 'tsconfig.json'))) out.push('npx tsc --noEmit');
    if (scripts.lint) out.push(`${prefix} lint`);
    return out;
}

async function phpCommands(root: string, composer: ComposerJson | null, topDirs: string[]): Promise<string[]> {
    const deps = Object.keys({ ...composer?.require, ...composer?.['require-dev'] });
    const has = (name: string) => deps.includes(name);
    const out: string[] = [];
    const isLaravel = await exists(path.join(root, 'artisan'));

    if (isLaravel && (topDirs.includes('tests') || has('phpunit/phpunit') || has('pestphp/pest'))) {
        out.push('php artisan test');
    } else if (has('phpunit/phpunit')) {
        out.push('php vendor/bin/phpunit');
    }
    if (has('laravel/pint')) out.push('php vendor/bin/pint --test');
    if (has('phpstan/phpstan') || has('larastan/larastan') || has('nunomaduro/larastan')) {
        out.push('php vendor/bin/phpstan analyse');
    }
    if (out.length === 0 && composer) out.push('composer validate --strict');
    return out;
}

export async function scanRepo(inputPath: string): Promise<RepoScan> {
    const { root, focusFile } = await resolveRepoRoot(inputPath);

    let top: Awaited<ReturnType<typeof listDir>>;
    try {
        top = await listDir(root);
    } catch {
        throw new Error('Folder tidak ditemukan atau tidak bisa dibaca.');
    }

    const pkg = await readJson<PackageJson>(path.join(root, 'package.json'));
    const composer = await readJson<ComposerJson>(path.join(root, 'composer.json'));
    const isLaravel = (await exists(path.join(root, 'artisan'))) || Boolean(composer?.require?.['laravel/framework']);
    const stack: RepoStack = isLaravel ? 'laravel' : composer ? 'php' : pkg ? 'node' : 'other';
    const phpLike = stack === 'laravel' || stack === 'php';

    const srcPath = path.join(root, 'src');
    const src = top.dirs.includes('src') ? await listDir(srcPath) : { dirs: [], files: [] };

    const suggestedPrefixes = phpLike
        ? [
            ...top.dirs.filter((d) => !NOT_SOURCE.has(d)).map((d) => `${d}/`),
            ...['composer.json'].filter((f) => top.files.includes(f)),
        ]
        : [
            ...src.dirs.map((d) => `src/${d}/`),
            ...top.dirs.filter((d) => d !== 'src' && !NOT_SOURCE.has(d)).map((d) => `${d}/`),
            ...ENTRY_FILES.filter((f) => src.files.includes(f)).map((f) => `src/${f}`),
        ];
    if (focusFile && !covered(suggestedPrefixes, focusFile)) suggestedPrefixes.push(focusFile);

    const suggestedCommands = [
        ...(phpLike ? await phpCommands(root, composer, top.dirs) : []),
        ...(pkg ? await nodeCommands(root, pkg) : []),
    ];

    const composerName = composer?.name?.split('/').pop();
    return {
        entries: [...top.dirs.map((d) => `${d}/`), ...top.files].slice(0, 80),
        srcEntries: src.dirs.map((d) => `${d}/`),
        suggestedPrefixes,
        suggestedRole: phpLike ? 'backend' : guessNodeRole(pkg),
        suggestedCommands,
        suggestedName: composerName || pkg?.name?.replace(/^@[^/]+\//, '') || path.basename(root),
        repoRoot: root,
        focusFile,
        stack,
        suggestedAuditRules: phpLike ? PHP_AUDIT_RULES : [],
    };
}
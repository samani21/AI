// Khusus server: pindai struktur tingkat atas sebuah repo untuk menyarankan pengaturan.
import fs from 'fs/promises';
import path from 'path';
import type { RepoRole, RepoScan } from './types';

const IGNORED = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage', '.turbo', '.vercel', '.bot-uploads']);
const NOT_SOURCE = new Set(['docs', 'postman']);
const ENTRY_FILES = ['server.ts', 'middleware.ts', 'index.ts', 'main.ts', 'app.ts'];
const FRONTEND_DEPS = ['next', 'react', 'vue', 'svelte', 'vite', 'nuxt', '@angular/core', 'astro'];
const BACKEND_DEPS = ['fastify', 'express', '@nestjs/core', 'koa', 'hono', 'prisma', '@prisma/client', 'socket.io'];

interface PackageJson {
    name?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
}

async function exists(p: string): Promise<boolean> {
    try {
        await fs.access(p);
        return true;
    } catch {
        return false;
    }
}

async function readPackage(repoPath: string): Promise<PackageJson | null> {
    try {
        return JSON.parse(await fs.readFile(path.join(repoPath, 'package.json'), 'utf-8')) as PackageJson;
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

function guessRole(pkg: PackageJson | null): RepoRole {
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

export async function scanRepo(repoPath: string): Promise<RepoScan> {
    let top: Awaited<ReturnType<typeof listDir>>;
    try {
        if (!(await fs.stat(repoPath)).isDirectory()) throw new Error('bukan folder');
        top = await listDir(repoPath);
    } catch {
        throw new Error('Folder tidak ditemukan atau tidak bisa dibaca.');
    }

    const srcPath = path.join(repoPath, 'src');
    const src = top.dirs.includes('src') ? await listDir(srcPath) : { dirs: [], files: [] };

    const suggestedPrefixes = [
        ...src.dirs.map((d) => `src/${d}/`),
        ...top.dirs.filter((d) => d !== 'src' && !NOT_SOURCE.has(d)).map((d) => `${d}/`),
        ...ENTRY_FILES.filter((f) => src.files.includes(f)).map((f) => `src/${f}`),
    ];

    const pkg = await readPackage(repoPath);
    const prefix = await runnerPrefix(repoPath);
    const scripts = pkg?.scripts ?? {};
    const suggestedCommands: string[] = [];
    if (scripts.typecheck) suggestedCommands.push(`${prefix} typecheck`);
    else if (await exists(path.join(repoPath, 'tsconfig.json'))) suggestedCommands.push('npx tsc --noEmit');
    if (scripts.lint) suggestedCommands.push(`${prefix} lint`);

    return {
        entries: [...top.dirs.map((d) => `${d}/`), ...top.files].slice(0, 80),
        srcEntries: src.dirs.map((d) => `${d}/`),
        suggestedPrefixes,
        suggestedRole: guessRole(pkg),
        suggestedCommands,
        suggestedName: pkg?.name?.replace(/^@[^/]+\//, '') || path.basename(repoPath),
    };
}
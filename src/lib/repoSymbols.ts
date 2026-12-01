// Khusus server: baca nama file dan fungsi dari kode sumber repo. Hanya membaca, tidak mengeksekusi apa pun.
import { resolveInside } from './safePath';
import type { RepoConfig, RepoFileSymbols, RepoStack, RepoSymbolScan } from './types';
import fs from 'fs/promises';
import type { Dirent } from 'fs';
import path from 'path';

const SKIP_DIRS = new Set([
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
const MAX_FILES = 400;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_SYMBOLS = 120;
const LARAVEL_ROOTS = ['app', 'routes', 'database'];
/** Hanya didaftar sebagai nama file (isinya berupa kelas anonim, tidak berguna untuk peta). */
const LIST_ONLY_PREFIXES = ['database/migrations/'];
const PHP_EXT = ['.php'];
const TS_EXT = ['.ts', '.tsx', '.js', '.jsx'];

const ROUTE_RE = /Route::(get|post|put|patch|delete|options|any|apiResource|resource|view)\(\s*['"]([^'"]+)['"]/g;
const PHP_DECL_RE = /^\s*(?:(?:abstract|final|readonly)\s+)*(class|interface|trait|enum)\s+(\w+)/m;
const PHP_METHOD_RE = /^\s*((?:(?:public|protected|private|static|abstract|final)\s+)*)function\s+&?(\w+)\s*\(/gm;

// TS/JS: hanya deklarasi di level atas file (kolom 0), supaya fungsi bersarang tidak ikut.
const TS_FUNCTION_RE = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/gm;
const TS_ARROW_RE =
    /^(?:export\s+)?(?:default\s+)?const\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=\n]+?)?=>/gm;
const TS_DECL_RE =
    /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(interface|type|enum|class)\s+([A-Za-z_$][\w$]*)/gm;
const TS_CONST_RE = /^export\s+const\s+([A-Za-z_$][\w$]*)/gm;

const extsFor = (stack: RepoStack): string[] =>
    stack === 'laravel' || stack === 'php' ? PHP_EXT : stack === 'node' ? TS_EXT : [...PHP_EXT, ...TS_EXT];

const isWanted = (name: string, exts: string[]): boolean =>
    exts.some((e) => name.endsWith(e)) && !name.endsWith('.blade.php') && !name.endsWith('.d.ts');

function unique(list: string[]): string[] {
    const all = [...new Set(list)];
    return all.length > MAX_SYMBOLS ? [...all.slice(0, MAX_SYMBOLS), `(+${all.length - MAX_SYMBOLS} lainnya)`] : all;
}

async function isDir(p: string): Promise<boolean> {
    try {
        return (await fs.stat(p)).isDirectory();
    } catch {
        return false;
    }
}

async function rootsFor(root: string, stack: RepoStack): Promise<string[]> {
    if (stack === 'laravel') {
        const found: string[] = [];
        for (const r of LARAVEL_ROOTS) if (await isDir(path.join(root, r))) found.push(r);
        return found.length > 0 ? found : [''];
    }
    if (stack === 'php') return [''];
    return (await isDir(path.join(root, 'src'))) ? ['src'] : [''];
}

async function walk(abs: string, rel: string, exts: string[], out: string[]): Promise<void> {
    if (out.length > MAX_FILES) return;
    let entries: Dirent[];
    try {
        entries = await fs.readdir(abs, { withFileTypes: true });
    } catch {
        return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
        if (out.length > MAX_FILES) return;
        if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
        const childRel = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) await walk(path.join(abs, e.name), childRel, exts, out);
        else if (e.isFile() && isWanted(e.name, exts)) out.push(childRel);
    }
}

function phpSymbols(source: string, relPath: string): { summary: string; symbols: string[] } {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*(?:\/\/|#).*$/gm, '');
    if (relPath.startsWith('routes/')) {
        const routes = [...code.matchAll(ROUTE_RE)].map((m) => `${m[1].toUpperCase()} ${m[2]}`);
        return { summary: 'rute', symbols: unique(routes) };
    }
    const decl = PHP_DECL_RE.exec(code);
    const methods = [...code.matchAll(PHP_METHOD_RE)].map((m) => {
        if (/\bprivate\b/.test(m[1])) return `private ${m[2]}()`;
        if (/\bprotected\b/.test(m[1])) return `protected ${m[2]}()`;
        return `${m[2]}()`;
    });
    return { summary: decl ? `${decl[1]} ${decl[2]}` : '', symbols: unique(methods) };
}

function tsSymbols(source: string): { summary: string; symbols: string[] } {
    const found: { at: number; text: string }[] = [];
    const functionNames = new Set<string>();

    for (const m of source.matchAll(TS_FUNCTION_RE)) {
        functionNames.add(m[1]);
        found.push({ at: m.index ?? 0, text: `${m[1]}()` });
    }
    for (const m of source.matchAll(TS_ARROW_RE)) {
        functionNames.add(m[1]);
        found.push({ at: m.index ?? 0, text: `${m[1]}()` });
    }
    for (const m of source.matchAll(TS_DECL_RE)) {
        found.push({ at: m.index ?? 0, text: `${m[1]} ${m[2]}` });
    }
    for (const m of source.matchAll(TS_CONST_RE)) {
        if (!functionNames.has(m[1])) found.push({ at: m.index ?? 0, text: m[1] });
    }

    found.sort((a, b) => a.at - b.at);
    return { summary: '', symbols: unique(found.map((f) => f.text)) };
}

async function readSymbols(root: string, rel: string): Promise<{ summary: string; symbols: string[] }> {
    if (LIST_ONLY_PREFIXES.some((p) => rel.startsWith(p))) return { summary: '', symbols: [] };
    const full = resolveInside(root, rel);
    const stat = await fs.stat(full);
    if (stat.size > MAX_FILE_BYTES) return { summary: 'file besar, isi tidak dibaca', symbols: [] };
    const source = await fs.readFile(full, 'utf-8');
    return rel.endsWith('.php') ? phpSymbols(source, rel) : tsSymbols(source);
}

export async function scanSymbols(repo: RepoConfig): Promise<RepoSymbolScan> {
    const root = path.resolve(repo.path);
    const exts = extsFor(repo.stack);
    const found: string[] = [];
    for (const r of await rootsFor(root, repo.stack)) {
        await walk(path.join(root, r), r, exts, found);
    }

    const focus = repo.focusFile.trim();
    if (focus && isWanted(path.basename(focus), exts)) {
        try {
            const full = resolveInside(root, focus);
            if ((await fs.stat(full)).isFile()) found.unshift(focus);
        } catch {
            /* file fokus tidak ada: abaikan */
        }
    }

    const all = [...new Set(found)];
    const truncated = all.length > MAX_FILES;
    const list = all.slice(0, MAX_FILES).sort((a, b) => a.localeCompare(b));

    const files: RepoFileSymbols[] = [];
    for (const rel of list) {
        try {
            const { summary, symbols } = await readSymbols(root, rel);
            files.push({ path: rel, summary, symbols, ...(rel === focus ? { focus: true } : {}) });
        } catch {
            files.push({ path: rel, summary: 'tidak bisa dibaca', symbols: [] });
        }
    }
    return { files, totalFiles: all.length, truncated };
}
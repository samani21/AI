// Khusus server: tree, baca, dan simpan berkas repo untuk halaman Editor.
import type { Dirent } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import type { EditorNode } from './editorTypes';
import { HttpError } from './response';
import { resolveInside } from './safePath';

export const MAX_EDIT_BYTES = 1_000_000;
const MAX_TREE_ENTRIES = 5000;
const MAX_DEPTH = 15;
const MAX_REL_LENGTH = 400;
const LOCKED_MESSAGE = 'Berkas ini dikunci untuk editor.';

/** Folder berat yang tidak ditampilkan, di kedalaman mana pun. */
const HIDDEN_DIRS = new Set(['node_modules', '.git']);
/** Folder berat yang tidak ditampilkan bila ada di akar repo. */
const ROOT_HIDDEN_DIRS = new Set(['.next', 'vendor']);
/** Data bot yang berisi kata sandi dan konfigurasi: selalu dikunci. */
const LOCKED_DIRS = new Set(['bot-databases']);
const LOCKED_FILES = new Set(['bot-config.json', 'bot-projects.json']);
/** Hanya di repo bot sendiri: berisi BOT_* dan EDITOR_*. */
const BOT_REPO_LOCKED_FILES = new Set(['.env.local']);

export interface RepoRoot {
    dir: string;
    isBotRepo: boolean;
}

export interface EditorFileContent {
    path: string;
    content: string;
    mtimeMs: number;
    size: number;
}

export interface EditorSaved {
    path: string;
    mtimeMs: number;
    size: number;
}

/** Berkas berubah di disk sejak dibuka di editor. */
export class EditorConflict extends Error {}

const hasCode = (err: unknown, ...codes: string[]): boolean =>
    typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string' && codes.includes(err.code);

const samePath = (a: string, b: string): boolean =>
    process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

export async function openRoot(repoPath: string): Promise<RepoRoot> {
    let dir: string;
    try {
        dir = await fs.realpath(repoPath);
    } catch {
        throw new HttpError(400, 'Folder repo tidak ditemukan di komputer ini.');
    }
    const stat = await fs.stat(dir);
    if (!stat.isDirectory()) throw new HttpError(400, 'Path repo bukan folder.');
    const botDir = await fs.realpath(process.cwd());
    return { dir, isBotRepo: samePath(dir, botDir) };
}

export function isLocked(rel: string, isBotRepo: boolean): boolean {
    const segments = rel.toLowerCase().split('/');
    const first = segments[0] ?? '';
    const name = segments[segments.length - 1] ?? '';
    if (segments.some((s) => HIDDEN_DIRS.has(s) || LOCKED_DIRS.has(s))) return true;
    if (ROOT_HIDDEN_DIRS.has(first)) return true;
    if (LOCKED_FILES.has(name)) return true;
    return isBotRepo && BOT_REPO_LOCKED_FILES.has(name);
}

function cleanRel(raw: string): string {
    const rel = raw.trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (!rel || rel.length > MAX_REL_LENGTH || rel.includes('\0') || rel.startsWith('/') || /^[A-Za-z]:/.test(rel)) {
        throw new HttpError(400, 'Path berkas tidak valid.');
    }
    if (rel.split('/').some((s) => s === '' || s === '.' || s === '..')) {
        throw new HttpError(400, 'Path berkas tidak valid.');
    }
    return rel;
}

function insideOrFail(base: string, target: string): string {
    try {
        return resolveInside(base, target);
    } catch {
        throw new HttpError(400, 'Path di luar repo ditolak.');
    }
}

export async function listTree(root: RepoRoot): Promise<{ nodes: EditorNode[]; truncated: boolean }> {
    let count = 0;
    let truncated = false;

    const walk = async (dir: string, relDir: string, depth: number): Promise<EditorNode[]> => {
        let entries: Dirent[];
        try {
            entries = await fs.readdir(dir, { withFileTypes: true });
        } catch {
            return [];
        }
        entries.sort((a, b) => {
            const aDir = a.isDirectory();
            const bDir = b.isDirectory();
            if (aDir !== bDir) return aDir ? -1 : 1;
            return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        });

        const out: EditorNode[] = [];
        for (const entry of entries) {
            // Symlink dilewati supaya tree tidak keluar dari repo.
            if (entry.isSymbolicLink()) continue;
            const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
            if (isLocked(rel, root.isBotRepo)) continue;
            if (count >= MAX_TREE_ENTRIES) {
                truncated = true;
                break;
            }
            if (entry.isDirectory()) {
                count += 1;
                if (depth >= MAX_DEPTH) truncated = true;
                const children = depth < MAX_DEPTH ? await walk(path.join(dir, entry.name), rel, depth + 1) : [];
                out.push({ name: entry.name, path: rel, kind: 'dir', children });
            } else if (entry.isFile()) {
                count += 1;
                out.push({ name: entry.name, path: rel, kind: 'file' });
            }
        }
        return out;
    };

    const nodes = await walk(root.dir, '', 0);
    return { nodes, truncated };
}

async function resolveFile(root: RepoRoot, raw: string) {
    const rel = cleanRel(raw);
    if (isLocked(rel, root.isBotRepo)) throw new HttpError(400, LOCKED_MESSAGE);
    const full = insideOrFail(root.dir, rel);

    let real: string;
    try {
        real = await fs.realpath(full);
    } catch (err: unknown) {
        if (hasCode(err, 'ENOENT', 'ENOTDIR')) throw new HttpError(404, 'Berkas tidak ada di repo.');
        throw err;
    }
    insideOrFail(root.dir, real);
    const realRel = path.relative(root.dir, real).split(path.sep).join('/');
    if (isLocked(realRel, root.isBotRepo)) throw new HttpError(400, LOCKED_MESSAGE);

    const stat = await fs.stat(real);
    if (!stat.isFile()) throw new HttpError(400, 'Bukan berkas.');
    return { rel, real, stat };
}

export async function readEditable(root: RepoRoot, raw: string): Promise<EditorFileContent> {
    const { rel, real, stat } = await resolveFile(root, raw);
    if (stat.size > MAX_EDIT_BYTES) throw new HttpError(400, 'Berkas lebih dari 1 MB, tidak dibuka di editor.');
    const buf = await fs.readFile(real);
    if (buf.includes(0)) throw new HttpError(400, 'Berkas biner tidak bisa dibuka di editor.');
    return { path: rel, content: buf.toString('utf-8'), mtimeMs: stat.mtimeMs, size: stat.size };
}

export async function writeEditable(
    root: RepoRoot,
    raw: string,
    content: string,
    baseMtime: number | undefined,
    force: boolean,
): Promise<EditorSaved> {
    if (Buffer.byteLength(content, 'utf-8') > MAX_EDIT_BYTES) {
        throw new HttpError(400, 'Isi berkas lebih dari 1 MB, tidak disimpan.');
    }
    if (content.includes('\0')) throw new HttpError(400, 'Isi berkas berisi karakter biner, tidak disimpan.');

    const { rel, real, stat } = await resolveFile(root, raw);
    if (!force && baseMtime !== undefined && Math.abs(stat.mtimeMs - baseMtime) > 1) {
        throw new EditorConflict('Berkas berubah di disk sejak dibuka.');
    }

    // Editor selalu memakai \n; berkas yang memakai CRLF dikembalikan ke CRLF.
    const current = stat.size <= MAX_EDIT_BYTES ? await fs.readFile(real, 'utf-8') : '';
    const text = current.includes('\r\n') ? content.replace(/\r?\n/g, '\r\n') : content;
    await fs.writeFile(real, text, 'utf-8');

    const after = await fs.stat(real);
    return { path: rel, mtimeMs: after.mtimeMs, size: after.size };
}

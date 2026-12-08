import fs from 'fs/promises';
import path from 'path';
import { readAllRepos } from './config';
import { listSections, normalizeEol, parseDocFile, readVersionLine, type PromptDocs } from './promptDoc';
import { isTargetName, toTarget, type PromptState, type PromptTarget, type SectionInfo } from './promptTypes';
import { resolveInside } from './safePath';
import type { RepoConfig } from './types';

const ROOT = process.cwd();
const PROMPT_DIR = 'prompts';
const LEGACY_FILE = 'PROMPPANEL.md';
const BACKUP_DIR = 'prompt-backups';
const MAX_BACKUPS = 20;

const promptDirPath = () => resolveInside(ROOT, PROMPT_DIR);
const backupDirPath = () => resolveInside(ROOT, BACKUP_DIR);
const legacyPath = () => resolveInside(ROOT, LEGACY_FILE);

/** Berkas milik bot di prompts/<TARGET>.md: tempat prompt target tanpa repo, dan sumber migrasi ke repo. */
function legacyTargetPath(target: PromptTarget): string {
    if (!isTargetName(target)) throw new Error(`Nama target "${target}" tidak valid.`);
    return resolveInside(promptDirPath(), `${target}.md`);
}

const hasCode = (err: unknown, code: string): boolean =>
    typeof err === 'object' && err !== null && 'code' in err && err.code === code;

const cleanText = (s: string): string => normalizeEol(s).replace(/\s+$/, '');

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function stamp(d = new Date()): string {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${pad(d.getMilliseconds(), 3)}`;
}

/**
 * Pindahan sekali jalan dari PROMPPANEL.md ke prompts/<TARGET>.md.
 * Berkas target yang sudah ada tidak ditimpa; berkas lama dipindah ke folder cadangan.
 */
async function migrateLegacy(): Promise<void> {
    let raw: string;
    try {
        raw = await fs.readFile(legacyPath(), 'utf-8');
    } catch (err) {
        if (hasCode(err, 'ENOENT')) return;
        throw err;
    }
    const docs = parseDocFile(raw);
    if (!docs) return;

    await fs.mkdir(promptDirPath(), { recursive: true });
    for (const [target, text] of Object.entries(docs)) {
        if (!isTargetName(target) || text.trim() === '') continue;
        try {
            await fs.writeFile(legacyTargetPath(target), `${cleanText(text)}\n`, { encoding: 'utf-8', flag: 'wx' });
        } catch (err) {
            if (!hasCode(err, 'EEXIST')) throw err;
        }
    }

    const dir = backupDirPath();
    await fs.mkdir(dir, { recursive: true });
    try {
        await fs.rename(legacyPath(), path.join(dir, `PROMPPANEL-${stamp()}.md`));
    } catch (err) {
        if (!hasCode(err, 'ENOENT')) throw err;
    }
}

let migrating: Promise<void> | null = null;

function ensureMigrated(): Promise<void> {
    if (!migrating) {
        migrating = migrateLegacy().finally(() => {
            migrating = null;
        });
    }
    return migrating;
}

/**
 * Berkas prompt di dalam folder repo (`promptFile`), atau null bila repo tidak bisa dipakai:
 * path atau nama berkas kosong, bukan .md, folder repo tidak ada, atau nama berkas keluar dari repo.
 */
async function repoPromptFile(repo: RepoConfig): Promise<string | null> {
    if (!repo.path || !repo.promptFile || !repo.promptFile.toLowerCase().endsWith('.md')) return null;
    try {
        if (!(await fs.stat(repo.path)).isDirectory()) return null;
        return resolveInside(repo.path, repo.promptFile);
    } catch {
        return null;
    }
}

/**
 * Target (id repo huruf besar) ke berkas prompt di repo-nya. Repo tab aktif didahulukan;
 * bila id sama di project lain, yang pertama menang.
 */
async function repoFiles(): Promise<Map<PromptTarget, string>> {
    const files = new Map<PromptTarget, string>();
    const seen = new Set<PromptTarget>();
    for (const repo of await readAllRepos()) {
        const target = toTarget(repo.id);
        if (!isTargetName(target) || seen.has(target)) continue;
        seen.add(target);
        const file = await repoPromptFile(repo);
        if (file) files.set(target, file);
    }
    return files;
}

interface Place {
    file: string;
    /** True bila berkasnya di folder repo; false bila di prompts/ milik bot. */
    inRepo: boolean;
}

async function placeFor(target: PromptTarget): Promise<Place> {
    if (!isTargetName(target)) throw new Error(`Nama target "${target}" tidak valid.`);
    const repoFile = (await repoFiles()).get(target);
    return repoFile ? { file: repoFile, inRepo: true } : { file: legacyTargetPath(target), inRepo: false };
}

async function readText(file: string): Promise<string | null> {
    try {
        return cleanText(await fs.readFile(file, 'utf-8'));
    } catch (err) {
        if (hasCode(err, 'ENOENT')) return null;
        throw err;
    }
}

/** Salin berkas ke prompt-backups/ dan sisakan 20 cadangan terbaru per target. Null bila berkas belum ada. */
async function backupExisting(target: PromptTarget, file: string): Promise<string | null> {
    try {
        await fs.access(file);
    } catch {
        return null;
    }
    const dir = backupDirPath();
    await fs.mkdir(dir, { recursive: true });
    const prefix = `${target}__`;
    const name = `${prefix}${stamp()}.md`;
    await fs.copyFile(file, path.join(dir, name));

    const files = (await fs.readdir(dir)).filter((f) => f.startsWith(prefix) && f.endsWith('.md')).sort();
    for (const old of files.slice(0, Math.max(0, files.length - MAX_BACKUPS))) {
        await fs.unlink(path.join(dir, old));
    }
    return name;
}

/** Pindahkan prompts/<TARGET>.md ke folder cadangan supaya tidak dimigrasi lagi. Gagal tidak melempar error. */
async function archiveLegacy(target: PromptTarget): Promise<void> {
    try {
        const dir = backupDirPath();
        await fs.mkdir(dir, { recursive: true });
        await fs.rename(legacyTargetPath(target), path.join(dir, `${target}__${stamp()}-lama.md`));
    } catch {
        /* gagal diarsipkan: berkas lama tetap di prompts/ dan dicoba lagi saat dibaca berikutnya */
    }
}

/** Tulis isi lama ke berkas repo (berkas repo yang ada dicadangkan dulu), lalu arsipkan berkas lama. */
async function moveIntoRepo(target: PromptTarget, file: string, text: string): Promise<boolean> {
    try {
        await fs.mkdir(path.dirname(file), { recursive: true });
        await backupExisting(target, file);
        const tmp = `${file}.tmp`;
        await fs.writeFile(tmp, `${text}\n`, 'utf-8');
        await fs.rename(tmp, file);
        await archiveLegacy(target);
        return true;
    } catch {
        return false;
    }
}

/**
 * Isi prompt satu target. Target berrepo dibaca dari folder repo. Bila prompts/<TARGET>.md masih ada,
 * isinya dipindah ke repo lebih dulu (migrasi sekali jalan), sehingga yang tampil di halaman Prompt
 * sama dengan sebelumnya.
 */
async function readTarget(target: PromptTarget, repoFile: string | null): Promise<string> {
    const old = await readText(legacyTargetPath(target));
    if (repoFile === null) return old ?? '';

    if (old !== null && old.trim() !== '') {
        const own = await readText(repoFile);
        if (own === old) {
            await archiveLegacy(target);
            return old;
        }
        await moveIntoRepo(target, repoFile, old);
        return old;
    }
    return (await readText(repoFile)) ?? '';
}

async function legacyTargets(): Promise<PromptTarget[]> {
    try {
        const names = await fs.readdir(promptDirPath());
        return names
            .filter((n) => n.endsWith('.md'))
            .map((n) => n.slice(0, -3))
            .filter(isTargetName);
    } catch (err) {
        if (hasCode(err, 'ENOENT')) return [];
        throw err;
    }
}

/** Semua prompt yang ada: di folder repo tiap project, ditambah prompts/ untuk target tanpa repo. Null bila belum ada satu pun. */
export async function readDocs(): Promise<PromptDocs | null> {
    await ensureMigrated();

    const files = await repoFiles();
    const targets = new Set<PromptTarget>([...Array.from(files.keys()), ...(await legacyTargets())]);

    const docs: PromptDocs = {};
    for (const target of Array.from(targets).sort()) {
        const text = await readTarget(target, files.get(target) ?? null);
        if (text.trim() !== '') docs[target] = text;
    }
    return Object.keys(docs).length > 0 ? docs : null;
}

/** Menulis satu prompt (cadangan dulu) ke repo targetnya. Mengembalikan nama cadangan, atau null bila berkasnya baru. */
export async function writeDoc(target: PromptTarget, text: string): Promise<string | null> {
    const place = await placeFor(target);
    await fs.mkdir(path.dirname(place.file), { recursive: true });
    const backup = await backupExisting(target, place.file);
    const tmp = `${place.file}.tmp`;
    await fs.writeFile(tmp, `${cleanText(text)}\n`, 'utf-8');
    await fs.rename(tmp, place.file);
    return backup;
}

/** Hanya target yang isinya berbeda yang ditulis. Mengembalikan nama cadangan dipisah koma, atau null. */
export async function writeChanged(before: PromptDocs, after: PromptDocs): Promise<string | null> {
    const backups: string[] = [];
    for (const [target, text] of Object.entries(after)) {
        if (cleanText(text) === cleanText(before[target] ?? '')) continue;
        const backup = await writeDoc(target, text);
        if (backup) backups.push(backup);
    }
    return backups.length > 0 ? backups.join(', ') : null;
}

/** Menghapus satu prompt (berkas di repo-nya) setelah dicadangkan. Mengembalikan nama cadangan. */
export async function deleteDoc(target: PromptTarget): Promise<string | null> {
    const place = await placeFor(target);
    const backup = await backupExisting(target, place.file);
    await fs.unlink(place.file);
    if (place.inRepo) {
        try {
            await fs.unlink(legacyTargetPath(target));
        } catch (err) {
            if (!hasCode(err, 'ENOENT')) throw err;
        }
    }
    return backup;
}

/** Target = prompt yang ada, urut abjad. */
export function listTargets(docs: PromptDocs | null): PromptTarget[] {
    return Object.keys(docs ?? {})
        .filter(isTargetName)
        .sort();
}

/** Prompt yang belum diimpor (teks kosong) tidak punya bagian sama sekali. */
const sectionsOf = (text: string): SectionInfo[] => (text.trim() === '' ? [] : listSections(text));

export function buildState(docs: PromptDocs | null, targets: PromptTarget[]): PromptState {
    const source: PromptDocs = docs ?? {};
    const out: PromptState = { exists: docs !== null, targets, docs: {}, sections: {}, versions: {} };
    for (const t of targets) {
        const text = source[t] ?? '';
        out.docs[t] = text;
        out.sections[t] = sectionsOf(text);
        out.versions[t] = readVersionLine(text);
    }
    return out;
}

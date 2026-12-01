import fs from 'fs/promises';
import path from 'path';
import { listSections, normalizeEol, parseDocFile, readVersionLine, type PromptDocs } from './promptDoc';
import { isTargetName, type PromptState, type PromptTarget, type SectionInfo } from './promptTypes';
import { resolveInside } from './safePath';

const ROOT = process.cwd();
const PROMPT_DIR = 'prompts';
const LEGACY_FILE = 'PROMPPANEL.md';
const BACKUP_DIR = 'prompt-backups';
const MAX_BACKUPS = 20;

const promptDirPath = () => resolveInside(ROOT, PROMPT_DIR);
const backupDirPath = () => resolveInside(ROOT, BACKUP_DIR);
const legacyPath = () => resolveInside(ROOT, LEGACY_FILE);

function targetPath(target: PromptTarget): string {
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
            await fs.writeFile(targetPath(target), `${cleanText(text)}\n`, { encoding: 'utf-8', flag: 'wx' });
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

/** Semua prompt yang ada di folder prompts/. Null bila belum ada satu pun. */
export async function readDocs(): Promise<PromptDocs | null> {
    await ensureMigrated();

    let names: string[];
    try {
        names = await fs.readdir(promptDirPath());
    } catch (err) {
        if (hasCode(err, 'ENOENT')) return null;
        throw err;
    }

    const docs: PromptDocs = {};
    for (const name of names.sort()) {
        if (!name.endsWith('.md')) continue;
        const target = name.slice(0, -3);
        if (!isTargetName(target)) continue;
        const text = cleanText(await fs.readFile(path.join(promptDirPath(), name), 'utf-8'));
        if (text.trim() !== '') docs[target] = text;
    }
    return Object.keys(docs).length > 0 ? docs : null;
}

/** Salin berkas target ke prompt-backups/ dan sisakan 20 cadangan terbaru per target. Null bila berkas belum ada. */
async function backupExisting(target: PromptTarget): Promise<string | null> {
    const file = targetPath(target);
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

/** Menulis satu prompt (cadangan dulu). Mengembalikan nama cadangan, atau null bila berkasnya baru. */
export async function writeDoc(target: PromptTarget, text: string): Promise<string | null> {
    const file = targetPath(target);
    await fs.mkdir(promptDirPath(), { recursive: true });
    const backup = await backupExisting(target);
    const tmp = `${file}.tmp`;
    await fs.writeFile(tmp, `${cleanText(text)}\n`, 'utf-8');
    await fs.rename(tmp, file);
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

/** Menghapus satu prompt setelah dicadangkan. Mengembalikan nama cadangan. */
export async function deleteDoc(target: PromptTarget): Promise<string | null> {
    const backup = await backupExisting(target);
    await fs.unlink(targetPath(target));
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

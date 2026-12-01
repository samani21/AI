import fs from 'fs/promises';
import path from 'path';
import { readBotConfig } from './config';
import { listSections, parseDocFile, readVersionLine, serializeDocs, type PromptDocs } from './promptDoc';
import { isTargetName, SPECIAL_TARGETS, toTarget, type PromptState, type PromptTarget, type SectionInfo } from './promptTypes';
import { resolveInside } from './safePath';

const ROOT = process.cwd();
const FILE_NAME = 'PROMPPANEL.md';
const BACKUP_DIR = 'prompt-backups';
const BACKUP_PREFIX = 'PROMPPANEL-';
const MAX_BACKUPS = 20;

const filePath = () => resolveInside(ROOT, FILE_NAME);
const backupDirPath = () => resolveInside(ROOT, BACKUP_DIR);

export async function readDocs(): Promise<PromptDocs | null> {
    try {
        return parseDocFile(await fs.readFile(filePath(), 'utf-8'));
    } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw err;
    }
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function stamp(d = new Date()): string {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${pad(d.getMilliseconds(), 3)}`;
}

async function backupExisting(): Promise<string | null> {
    try {
        await fs.access(filePath());
    } catch {
        return null;
    }
    const dir = backupDirPath();
    await fs.mkdir(dir, { recursive: true });
    const name = `${BACKUP_PREFIX}${stamp()}.md`;
    await fs.copyFile(filePath(), path.join(dir, name));

    const files = (await fs.readdir(dir)).filter((f) => f.startsWith(BACKUP_PREFIX) && f.endsWith('.md')).sort();
    for (const old of files.slice(0, Math.max(0, files.length - MAX_BACKUPS))) {
        await fs.unlink(path.join(dir, old));
    }
    return name;
}

/** Menulis PROMPPANEL.md (cadangan dulu). Mengembalikan nama file cadangan, atau null bila file belum ada. */
export async function writeDocs(docs: PromptDocs): Promise<string | null> {
    const backup = await backupExisting();
    const tmp = `${filePath()}.tmp`;
    await fs.writeFile(tmp, serializeDocs(docs), 'utf-8');
    await fs.rename(tmp, filePath());
    return backup;
}

/**
 * Semua target yang boleh dipakai: yang sudah ada di file, id repo project aktif, lalu target khusus.
 * Bila konfigurasi tidak terbaca, daftar tetap berisi target di file dan target khusus.
 */
export async function slotTargets(docs: PromptDocs | null): Promise<PromptTarget[]> {
    const fromDocs = docs ? Object.keys(docs) : [];
    let fromRepos: PromptTarget[] = [];
    try {
        fromRepos = (await readBotConfig()).repos.map((r) => toTarget(r.id));
    } catch {
        /* konfigurasi tidak terbaca: pakai target yang ada di file */
    }
    return [...new Set([...fromDocs, ...fromRepos, ...SPECIAL_TARGETS])].filter(isTargetName);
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

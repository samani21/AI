import fs from 'fs/promises';
import path from 'path';
import { listSections, parseDocFile, readVersionLine, serializeDocs, type PromptDocs } from './promptDoc';
import { resolveInside } from './safePath';
import type { PromptState, SectionInfo } from './promptTypes';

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

/** Prompt yang belum diimpor (teks kosong) tidak punya bagian sama sekali. */
const sectionsOf = (text: string): SectionInfo[] => (text.trim() === '' ? [] : listSections(text));

export function buildState(docs: PromptDocs | null): PromptState {
    if (!docs) {
        return {
            exists: false,
            fe: '',
            be: '',
            canvas: '',
            sections: { FE: [], BE: [], CANVAS: [] },
            versions: { FE: '', BE: '', CANVAS: '' },
        };
    }
    return {
        exists: true,
        fe: docs.FE,
        be: docs.BE,
        canvas: docs.CANVAS,
        sections: { FE: sectionsOf(docs.FE), BE: sectionsOf(docs.BE), CANVAS: sectionsOf(docs.CANVAS) },
        versions: {
            FE: readVersionLine(docs.FE),
            BE: readVersionLine(docs.BE),
            CANVAS: readVersionLine(docs.CANVAS),
        },
    };
}
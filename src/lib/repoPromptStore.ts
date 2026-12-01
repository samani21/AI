// Khusus server: membuat atau memperbarui file prompt di akar sebuah repo.
import fs from 'fs/promises';
import { HttpError } from './response';
import { buildRepoPrompt, mergeRepoPrompt } from './repoPrompt';
import { scanSymbols } from './repoSymbols';
import { resolveInside } from './safePath';
import type { RepoConfig, RepoPromptResponse, RepoSymbolScan } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

async function readIfExists(file: string): Promise<string> {
    try {
        return await fs.readFile(file, 'utf-8');
    } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return '';
        throw err;
    }
}

/** write=false: hanya pratinjau (tidak menulis apa pun). */
export async function generateRepoPrompt(project: string, repo: RepoConfig, write: boolean): Promise<RepoPromptResponse> {
    if (!repo.path) throw new HttpError(400, `Path repo ${repo.name} belum diisi.`);
    if (!repo.promptFile) throw new HttpError(400, `Repo ${repo.name} belum punya nama file prompt (atur di Pengaturan).`);

    const filePath = resolveInside(repo.path, repo.promptFile);
    const existing = await readIfExists(filePath);

    let scan: RepoSymbolScan | null = null;
    try {
        scan = await scanSymbols(repo);
    } catch {
        scan = null;
    }

    const ctx = { project, repo, scan, date: localDate() };
    const prompt = existing ? mergeRepoPrompt(existing, ctx) : buildRepoPrompt(ctx);

    if (write) {
        if (existing) await fs.copyFile(filePath, `${filePath}.bak`);
        await fs.writeFile(filePath, prompt, 'utf-8');
    }

    return {
        success: true,
        filePath,
        mode: existing ? 'updated' : 'created',
        written: write,
        fileCount: scan?.files.length ?? 0,
        truncated: scan?.truncated ?? false,
        preview: prompt,
    };
}
import fs from 'fs/promises';
import path from 'path';
import { readBotConfig } from '@/lib/config';
import { mergeCollectionFile } from '@/lib/postmanFiles';
import { errorMessage, fail, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';
import type { ParsedFile } from '@/lib/claudeParser';
import type { ApplyResultItem, BotConfig } from '@/lib/types';

// POSTMAN ikut ke repo backend (perilaku sama seperti sebelumnya)
const repoDirFor = (target: string, config: BotConfig): string =>
    target === 'POSTMAN' ? config.repoBe : (config.repos.find((r) => r.id === target)?.path ?? '');

/** Collection Postman dari jawaban AI digabung ke collection yang sudah ada, bukan ditulis sebagai berkas baru. */
const isCollectionFile = (file: ParsedFile): boolean =>
    file.target === 'POSTMAN' && /\.postman_collection\.json$/i.test(file.path);

async function writeOne(file: ParsedFile, config: BotConfig): Promise<ApplyResultItem> {
    const base: ApplyResultItem = { path: file.path, target: file.target, status: 'error' };
    const baseDir = repoDirFor(file.target, config);
    if (!baseDir) return { ...base, error: 'Path repo belum diisi' };

    try {
        if (isCollectionFile(file)) {
            const merged = await mergeCollectionFile(baseDir, file.content, path.basename(file.path.replace(/\\/g, '/')));
            return { ...base, fullPath: resolveInside(baseDir, merged.path), status: 'ok' };
        }

        const fullPath = resolveInside(baseDir, file.path);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, file.content, 'utf-8');
        return { ...base, fullPath, status: 'ok' };
    } catch (err) {
        return { ...base, error: errorMessage(err, 'Gagal menulis file') };
    }
}

export async function POST(req: Request) {
    try {
        const { files } = (await req.json()) as { files?: ParsedFile[] };
        if (!Array.isArray(files) || files.length === 0) {
            return fail('Tidak ada file yang dipilih.', 400);
        }

        const config = await readBotConfig();
        const results: ApplyResultItem[] = [];
        for (const file of files) results.push(await writeOne(file, config));

        return ok({ results });
    } catch (err) {
        return fail(errorMessage(err, 'Terjadi kesalahan server'));
    }
}

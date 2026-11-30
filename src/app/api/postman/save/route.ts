import fs from 'fs/promises';
import { readBotConfig } from '@/lib/config';
import { assertCollectionPath, loadWithOverrides, parseOverrides } from '@/lib/postmanCollection';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { postmanRelPath?: unknown; overrides?: unknown };
        const rel = assertCollectionPath(body.postmanRelPath);
        const overrides = parseOverrides(body.overrides);
        if (overrides.length === 0) throw new HttpError(400, 'Belum ada perubahan untuk disimpan.');

        const config = await readBotConfig();
        const collection = await loadWithOverrides(config.repoBe, rel, overrides);
        await fs.writeFile(resolveInside(config.repoBe, rel), `${JSON.stringify(collection, null, 2)}\n`, 'utf-8');

        return ok({ message: `Perubahan ${overrides.length} request disimpan ke ${rel}.` });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal menyimpan koleksi'));
    }
}
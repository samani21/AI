import fs from 'fs/promises';
import path from 'path';
import { readBotConfig } from '@/lib/config';
import { UPLOAD_DIR } from '@/lib/postmanCollection';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
    try {
        const form = await req.formData();
        const file = form.get('file');
        if (!(file instanceof File)) throw new HttpError(400, 'File tidak ditemukan di permintaan.');
        if (file.size === 0) throw new HttpError(400, 'File kosong.');
        if (file.size > MAX_BYTES) throw new HttpError(400, 'File terlalu besar (maks 10 MB).');

        const safeName = path.basename(file.name).replace(/[^\w.-]+/g, '_') || 'file';
        const relPath = `${UPLOAD_DIR}/${Date.now()}-${safeName}`;

        const config = await readBotConfig();
        const fullPath = resolveInside(config.repoBe, relPath);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, Buffer.from(await file.arrayBuffer()));

        return ok({ filePath: relPath, fileName: file.name });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal mengunggah file'));
    }
}
import fs from 'fs/promises';
import { readProjects } from '@/lib/config';
import { MAX_FILE_BYTES, MAX_REQUEST_FILES, isSecretPath, normalizePath, type ReadFileItem } from '@/lib/fileRequest';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';

interface ReadRequest {
    repoId?: unknown;
    tabId?: unknown;
    paths?: unknown;
}

const hasCode = (err: unknown, ...codes: string[]): boolean =>
    typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string' && codes.includes(err.code);

async function readOne(realRoot: string, raw: string): Promise<ReadFileItem> {
    const rel = normalizePath(raw);
    if (!rel) return { path: raw, status: 'error', message: 'Path tidak valid.' };
    if (isSecretPath(rel)) {
        return { path: rel, status: 'diblokir', message: 'Berkas rahasia atau folder terlarang, tidak dibaca.' };
    }

    try {
        const full = await fs.realpath(resolveInside(realRoot, rel));
        resolveInside(realRoot, full);

        const stat = await fs.stat(full);
        if (!stat.isFile()) return { path: rel, status: 'error', message: 'Bukan berkas.' };
        if (stat.size > MAX_FILE_BYTES) {
            return { path: rel, status: 'terlalu-besar', message: `Lebih dari ${Math.round(MAX_FILE_BYTES / 1000)} KB.` };
        }

        const buf = await fs.readFile(full);
        if (buf.includes(0)) return { path: rel, status: 'bukan-teks', message: 'Berkas biner, tidak disalin.' };
        return { path: rel, status: 'ok', content: buf.toString('utf-8') };
    } catch (err: unknown) {
        if (hasCode(err, 'ENOENT', 'ENOTDIR')) return { path: rel, status: 'tidak-ada', message: 'Berkas tidak ada di repo.' };
        return { path: rel, status: 'error', message: errorMessage(err, 'Gagal membaca berkas.') };
    }
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as ReadRequest;
        const repoId = typeof body.repoId === 'string' ? body.repoId : '';
        const tabId = typeof body.tabId === 'string' ? body.tabId : '';
        if (!Array.isArray(body.paths) || body.paths.length === 0) {
            throw new HttpError(400, 'Tidak ada path yang diminta.');
        }
        if (body.paths.length > MAX_REQUEST_FILES) {
            throw new HttpError(400, `Maksimal ${MAX_REQUEST_FILES} berkas per permintaan.`);
        }
        const paths = body.paths.filter((p): p is string => typeof p === 'string');

        const snap = await readProjects();
        if (tabId && tabId !== snap.activeTabId) {
            throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
        }
        const repo = snap.config.repos.find((r) => r.id === repoId);
        if (!repo) throw new HttpError(400, 'Repo tidak ada di konfigurasi tersimpan. Simpan pengaturan dulu.');
        if (!repo.path) throw new HttpError(400, `Path repo ${repo.name || repo.id} belum diisi.`);

        let root: string;
        try {
            root = await fs.realpath(repo.path);
        } catch {
            throw new HttpError(400, 'Folder repo tidak ditemukan atau tidak bisa dibaca.');
        }

        const files: ReadFileItem[] = [];
        for (const p of paths) files.push(await readOne(root, p));
        return ok({ repoId, files });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal membaca berkas'), 500);
    }
}

import { readProjects } from '@/lib/config';
import { fail, HttpError, ok } from '@/lib/response';
import { assertRepoDir, assertTabId } from '@/lib/taskStore';
import { deleteRepoNotes, readRepoNotes, sanitizeNotes, writeRepoNotes } from '@/lib/ujiCatatanStore';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const raw: unknown = await req.json();
    if (isRecord(raw)) return raw;
  } catch {
    /* body rusak: jatuh ke error di bawah */
  }
  throw new HttpError(400, 'Body harus berupa JSON object');
}

export async function POST(req: Request) {
  try {
    const body = await readBody(req);
    const action = str(body.action);
    const tabId = assertTabId(body.tabId);
    const repoId = str(body.repoId).trim();
    if (!repoId) throw new HttpError(400, 'Repo belum dipilih');

    const snap = await readProjects();
    if (!snap.tabs.some((t) => t.id === tabId)) throw new HttpError(404, 'Tab tidak ditemukan');
    if (snap.activeTabId !== tabId) {
      throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
    }
    const repo = snap.config.repos.find((r) => r.id === repoId);
    if (!repo) throw new HttpError(404, 'Repo tidak ditemukan di project ini');
    const dir = repo.path.trim();
    if (!dir) throw new HttpError(400, 'Path repo belum diisi');
    await assertRepoDir(dir);

    if (action === 'read') {
      return ok({ notes: await readRepoNotes(dir) });
    }

    if (action === 'save') {
      const notes = sanitizeNotes(body.notes);
      if (!notes) throw new HttpError(400, 'Catatan uji kosong atau bentuknya tidak valid');
      await writeRepoNotes(dir, { ...notes, savedAt: new Date().toISOString() });
      return ok();
    }

    if (action === 'clear') {
      await deleteRepoNotes(dir);
      return ok();
    }

    throw new HttpError(400, 'Aksi tidak dikenal');
  } catch (e: unknown) {
    if (e instanceof HttpError) return fail(e.message, e.status);
    return fail(e instanceof Error ? e.message : 'Terjadi kesalahan di server', 500);
  }
}

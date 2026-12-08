import { readProjects } from '@/lib/config';
import { editorAuthConfig, editorCredentialsMatch, issueEditorToken, verifyEditorToken } from '@/lib/editorAuth';
import { EditorConflict, listTree, openRoot, readEditable, writeEditable } from '@/lib/editorFiles';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

const TAB_ID_REGEX = /^p-[a-z0-9]{1,16}$/;
const FILE_ACTIONS = ['tree', 'read', 'write'];
const MAX_FAILS = 5;
const LOCK_MS = 30_000;

// Penghitung salah login editor, terpisah dari login bot.
let fails = 0;
let lockedUntil = 0;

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

/**
 * Login editor salah dan sesi editor habis dijawab 403, bukan 401:
 * 401 membuat pembungkus fetch di authClient mengeluarkan login bot.
 */
const editorLocked = (message: string) => fail(message, 403, { editorLocked: true });

export async function POST(req: Request) {
    try {
        const auth = editorAuthConfig();
        if (!auth.ok) throw new HttpError(503, auth.message);

        const body = await readBody(req);
        const action = str(body.action);

        if (action === 'login') {
            const now = Date.now();
            if (now < lockedUntil) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi sebentar.');
            const valid = editorCredentialsMatch(auth.config, str(body.username), str(body.password));
            if (!valid) {
                fails += 1;
                if (fails >= MAX_FAILS) {
                    lockedUntil = now + LOCK_MS;
                    fails = 0;
                }
                return editorLocked('Username atau password editor salah.');
            }
            fails = 0;
            return ok(issueEditorToken(auth.config.secret));
        }

        if (!FILE_ACTIONS.includes(action)) throw new HttpError(400, 'Aksi tidak dikenal.');
        if (!verifyEditorToken(auth.config.secret, str(body.editorToken))) {
            return editorLocked('Sesi editor berakhir. Masuk lagi dengan akun editor.');
        }

        const tabId = str(body.tabId);
        if (!TAB_ID_REGEX.test(tabId)) throw new HttpError(400, 'tabId tidak valid');
        const snapshot = await readProjects();
        if (!snapshot.tabs.some((t) => t.id === tabId)) throw new HttpError(404, 'Tab tidak ditemukan');
        if (snapshot.activeTabId !== tabId) {
            throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
        }

        const repo = snapshot.config.repos.find((r) => r.id === str(body.repoId));
        if (!repo) throw new HttpError(404, 'Repo tidak ditemukan.');
        if (!repo.path) throw new HttpError(400, `Path repo ${repo.name || repo.id} belum diisi.`);
        const root = await openRoot(repo.path);

        if (action === 'tree') {
            const tree = await listTree(root);
            return ok({ repoId: repo.id, tree: tree.nodes, truncated: tree.truncated });
        }

        if (action === 'read') {
            return ok({ repoId: repo.id, ...(await readEditable(root, str(body.path))) });
        }

        if (typeof body.content !== 'string') throw new HttpError(400, 'Isi berkas wajib berupa teks.');
        const baseMtime =
            typeof body.baseMtime === 'number' && Number.isFinite(body.baseMtime) ? body.baseMtime : undefined;
        const saved = await writeEditable(root, str(body.path), body.content, baseMtime, body.force === true);
        return ok({ repoId: repo.id, ...saved });
    } catch (e: unknown) {
        if (e instanceof EditorConflict) return fail(e.message, 409, { conflict: true });
        if (e instanceof HttpError) return fail(e.message, e.status);
        return fail(errorMessage(e, 'Terjadi kesalahan di server'), 500);
    }
}

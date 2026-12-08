import { readProjects, type ProjectsSnapshot } from '@/lib/config';
import { fail, HttpError, ok } from '@/lib/response';
import { addDrafts, parseTasks } from '@/lib/taskParser';
import {
    assertRepoDir,
    assertTabId,
    newTaskId,
    readRepoTasks,
    readTasks,
    writeRepoTasks,
    writeTasks,
} from '@/lib/taskStore';
import {
    isTaskPriority,
    isTaskStatus,
    MAX_DESCRIPTION,
    MAX_NOTE,
    MAX_TITLE,
    type TaskDraft,
    type TaskItem,
} from '@/lib/taskTypes';

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

interface TaskBox {
    tasks: TaskItem[];
    save: (next: TaskItem[]) => Promise<void>;
}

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
 * Tempat tugas disimpan. Dengan `repoId`: tasks.json di akar repo itu.
 * Tanpa `repoId`: berkas lama per tab (bot-tasks/<idTab>.json).
 */
async function openBox(body: Record<string, unknown>, tabId: string, snap: ProjectsSnapshot): Promise<TaskBox> {
    const repoId = str(body.repoId).trim();
    if (!repoId) {
        return { tasks: await readTasks(tabId), save: (next) => writeTasks(tabId, next) };
    }

    if (snap.activeTabId !== tabId) {
        throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
    }
    const repos = snap.config.repos;
    const repo = repos.find((r) => r.id === repoId);
    if (!repo) throw new HttpError(404, 'Repo tidak ditemukan di project ini');
    const dir = repo.path.trim();
    if (!dir) throw new HttpError(400, 'Path repo belum diisi');
    await assertRepoDir(dir);

    // Tugas lama per tab dipakai hanya oleh repo pertama, sampai tasks.json repo itu ada.
    const legacyTabId = repos[0]?.id === repoId ? tabId : undefined;
    return {
        tasks: await readRepoTasks(dir, legacyTabId),
        save: (next) => writeRepoTasks(dir, next),
    };
}

function manualDraft(body: Record<string, unknown>): TaskDraft[] {
    const title = str(body.title).trim().slice(0, MAX_TITLE);
    if (!title) return [];
    return [
        {
            title,
            description: str(body.description).trim().slice(0, MAX_DESCRIPTION),
            note: str(body.note).trim().slice(0, MAX_NOTE),
            priority: isTaskPriority(body.priority) ? body.priority : 'sedang',
        },
    ];
}

function patchTask(task: TaskItem, body: Record<string, unknown>): TaskItem {
    const title = str(body.title).trim().slice(0, MAX_TITLE);
    return {
        ...task,
        title: title || task.title,
        description:
            typeof body.description === 'string' ? body.description.trim().slice(0, MAX_DESCRIPTION) : task.description,
        note: typeof body.note === 'string' ? body.note.trim().slice(0, MAX_NOTE) : task.note,
        status: isTaskStatus(body.status) ? body.status : task.status,
        priority: isTaskPriority(body.priority) ? body.priority : task.priority,
    };
}

function summarize(added: number, skipped: number): string {
    if (added === 0) return `Tidak ada tugas baru: ${skipped} dilewati (judul sama atau daftar penuh).`;
    const tail = skipped > 0 ? `, ${skipped} dilewati (judul sama atau daftar penuh)` : '';
    return `${added} tugas ditambahkan${tail}.`;
}

export async function POST(req: Request) {
    try {
        const body = await readBody(req);
        const action = str(body.action);
        const tabId = assertTabId(body.tabId);

        const snap = await readProjects();
        if (!snap.tabs.some((t) => t.id === tabId)) throw new HttpError(404, 'Tab tidak ditemukan');

        const box = await openBox(body, tabId, snap);
        const tasks = box.tasks;

        if (action === 'list') return ok({ tasks });

        if (action === 'import' || action === 'add') {
            const drafts = action === 'import' ? parseTasks(str(body.text)) : manualDraft(body);
            if (drafts.length === 0) {
                throw new HttpError(
                    400,
                    action === 'import'
                        ? 'Tidak ada tugas terbaca. Pastikan tiap tugas satu baris dan diawali "- ".'
                        : 'Judul tugas tidak boleh kosong',
                );
            }
            const result = addDrafts(tasks, drafts, new Date().toISOString(), newTaskId);
            if (result.added > 0) await box.save(result.tasks);
            return ok({
                tasks: result.tasks,
                added: result.added,
                skipped: result.skipped,
                message: summarize(result.added, result.skipped),
            });
        }

        if (action === 'update') {
            const id = str(body.id);
            const index = tasks.findIndex((t) => t.id === id);
            if (index < 0) throw new HttpError(404, 'Tugas tidak ditemukan');
            const next = tasks.map((t, i) => (i === index ? patchTask(t, body) : t));
            await box.save(next);
            return ok({ tasks: next });
        }

        if (action === 'delete') {
            const id = str(body.id);
            if (!tasks.some((t) => t.id === id)) throw new HttpError(404, 'Tugas tidak ditemukan');
            const next = tasks.filter((t) => t.id !== id);
            await box.save(next);
            return ok({ tasks: next });
        }

        if (action === 'clear-done') {
            const next = tasks.filter((t) => t.status !== 'selesai');
            if (next.length !== tasks.length) await box.save(next);
            return ok({ tasks: next });
        }

        throw new HttpError(400, 'Aksi tidak dikenal');
    } catch (e: unknown) {
        if (e instanceof HttpError) return fail(e.message, e.status);
        return fail(e instanceof Error ? e.message : 'Terjadi kesalahan di server', 500);
    }
}

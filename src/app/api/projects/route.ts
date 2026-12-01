import {
    activateProject,
    closeProject,
    createProject,
    renameProject,
    type ProjectsSnapshot,
} from '@/lib/config';
import { errorMessage, fail, ok } from '@/lib/response';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

async function run(body: Record<string, unknown>): Promise<ProjectsSnapshot> {
    switch (str(body.action)) {
        case 'create':
            return createProject();
        case 'activate':
            return activateProject(str(body.id));
        case 'rename':
            return renameProject(str(body.id), str(body.name));
        case 'close':
            return closeProject(str(body.id));
        default:
            throw new Error('Aksi tab tidak dikenal');
    }
}

export async function POST(req: Request) {
    try {
        const body: unknown = await req.json();
        const snap = await run(typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {});
        return ok({ data: snap.config, tabs: snap.tabs, activeTabId: snap.activeTabId });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal memproses tab'));
    }
}

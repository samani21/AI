import { readProjects, updateActiveProject } from '@/lib/config';
import { errorMessage, fail, ok } from '@/lib/response';

export async function GET() {
    const snap = await readProjects();
    return ok({ data: snap.config, tabs: snap.tabs, activeTabId: snap.activeTabId });
}

export async function POST(req: Request) {
    try {
        const body: unknown = await req.json();
        // `tabId` opsional: bila dikirim, server menolak simpan jika tab aktif sudah berbeda.
        const tabId =
            typeof body === 'object' && body !== null && 'tabId' in body && typeof body.tabId === 'string'
                ? body.tabId
                : undefined;
        const snap = await updateActiveProject(body, tabId);
        return ok({ data: snap.config, tabs: snap.tabs, activeTabId: snap.activeTabId });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menyimpan konfigurasi'));
    }
}

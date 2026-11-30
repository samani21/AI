import path from 'path';
import { errorMessage, fail, ok } from '@/lib/response';
import { scanRepo } from '@/lib/repoScan';

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { path?: unknown };
        const repoPath = typeof body.path === 'string' ? body.path.trim() : '';
        if (!repoPath || !path.isAbsolute(repoPath)) {
            return fail('Isi dulu path absolut folder repo (mis. D:\\Project\\app).', 400);
        }
        return ok({ scan: await scanRepo(repoPath) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal memindai folder'), 400);
    }
}
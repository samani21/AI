import { readBotConfig } from '@/lib/config';
import { runFeAudit } from '@/lib/feAudit';
import { errorMessage, fail, ok } from '@/lib/response';

export async function POST(req: Request) {
    try {
        const body = (await req.json().catch(() => ({}))) as { repoId?: string };
        const config = await readBotConfig();
        const repo = body.repoId
            ? config.repos.find((r) => r.id === body.repoId)
            : config.repos.find((r) => r.auditRules.length > 0);

        if (!repo) return fail('Repo untuk audit tidak ditemukan.', 400);
        if (!repo.path) return fail(`Path repo ${repo.name} belum diisi.`, 400);
        if (repo.auditRules.length === 0) return fail(`Repo ${repo.name} belum punya aturan audit.`, 400);

        return ok({ summary: await runFeAudit(repo.path, repo.auditRules) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menjalankan audit kode'));
    }
}
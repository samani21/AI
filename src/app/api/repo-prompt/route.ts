import { readBotConfig } from '@/lib/config';
import { generateRepoPrompt } from '@/lib/repoPromptStore';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface RepoPromptRequest {
    repoId?: unknown;
    write?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as RepoPromptRequest;
        const repoId = typeof body.repoId === 'string' ? body.repoId : '';
        const config = await readBotConfig();
        const repo = config.repos.find((r) => r.id === repoId);
        if (!repo) throw new HttpError(400, 'Repo tidak ada di konfigurasi tersimpan. Simpan pengaturan dulu.');
        return ok(await generateRepoPrompt(config.project, repo, body.write === true));
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal membuat prompt repo'), 500);
    }
}
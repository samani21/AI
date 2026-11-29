//src/app/api/fe-audit/route.ts
import { readBotConfig } from '@/lib/config';
import { runFeAudit } from '@/lib/feAudit';
import { errorMessage, fail, ok } from '@/lib/response';

export async function POST() {
    try {
        const config = await readBotConfig();
        return ok({ summary: await runFeAudit(config.repoFe) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menjalankan audit D2 FE'));
    }
}

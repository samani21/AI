//src/app/api/config/route.ts
import { readBotConfig, updateBotConfig } from '@/lib/config';
import { errorMessage, fail, ok } from '@/lib/response';
import type { BotConfig } from '@/lib/types';

export async function GET() {
    return ok({ data: await readBotConfig() });
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as Partial<BotConfig>;
        return ok({ data: await updateBotConfig(body) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menyimpan konfigurasi'));
    }
}

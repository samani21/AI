import { readBotConfig, updateBotConfig } from '@/lib/config';
import { errorMessage, fail, ok } from '@/lib/response';

export async function GET() {
    return ok({ data: await readBotConfig() });
}

export async function POST(req: Request) {
    try {
        const body: unknown = await req.json();
        return ok({ data: await updateBotConfig(body) });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menyimpan konfigurasi'));
    }
}
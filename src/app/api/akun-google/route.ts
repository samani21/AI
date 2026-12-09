import { addAccount, listAccounts, markAccount, removeAccount } from '@/lib/akunGoogleStore';
import type { GoogleAccount } from '@/lib/akunGoogleTypes';
import { fail, HttpError, ok } from '@/lib/response';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
    try {
        const data: unknown = await req.json();
        return isRecord(data) ? data : {};
    } catch {
        return {};
    }
}

async function handle(body: Record<string, unknown>): Promise<GoogleAccount[]> {
    const action = typeof body.action === 'string' ? body.action : '';
    const email = typeof body.email === 'string' ? body.email : '';
    switch (action) {
        case 'list':
            return listAccounts();
        case 'add':
            return addAccount(email);
        case 'delete':
            return removeAccount(email);
        case 'mark':
            if (typeof body.marked !== 'boolean') {
                throw new HttpError(400, 'Nilai marked harus true atau false.');
            }
            return markAccount(email, body.marked);
        default:
            throw new HttpError(400, 'Aksi tidak dikenal.');
    }
}

export async function POST(req: Request) {
    try {
        const accounts = await handle(await readBody(req));
        return ok({ accounts });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(err instanceof Error ? err.message : 'Terjadi kesalahan di server.', 500);
    }
}

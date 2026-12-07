import { AUTH_HEADER, authConfig, credentialsMatch, issueToken, verifyToken } from '@/lib/auth';
import { fail, ok } from '@/lib/response';

interface AuthRequest {
    action?: unknown;
    username?: unknown;
    password?: unknown;
}

const MAX_FAILS = 5;
const LOCK_MS = 30_000;

// Bot ini dipakai pribadi, jadi satu penghitung untuk seluruh proses sudah cukup.
let fails = 0;
let lockedUntil = 0;

export async function POST(req: Request) {
    const config = authConfig();
    if (!config) {
        return fail(
            'Login belum diatur di server. Isi BOT_USERNAME, BOT_PASSWORD, dan BOT_AUTH_SECRET di .env.local lalu jalankan ulang server.',
            503,
        );
    }

    let body: AuthRequest;
    try {
        body = (await req.json()) as AuthRequest;
    } catch {
        return fail('Body harus berupa JSON.', 400);
    }

    if (body.action === 'check') {
        const valid = await verifyToken(config.secret, req.headers.get(AUTH_HEADER));
        return valid ? ok() : fail('Sesi tidak valid.', 401);
    }

    if (body.action !== 'login') return fail('Aksi tidak dikenal.', 400);
    if (typeof body.username !== 'string' || typeof body.password !== 'string') {
        return fail('Username dan password wajib diisi.', 400);
    }

    const now = Date.now();
    if (now < lockedUntil) return fail('Terlalu banyak percobaan. Coba lagi sebentar.', 429);

    const valid = await credentialsMatch(config, body.username, body.password);
    if (!valid) {
        fails += 1;
        if (fails >= MAX_FAILS) {
            lockedUntil = now + LOCK_MS;
            fails = 0;
        }
        return fail('Username atau password salah.', 401);
    }

    fails = 0;
    return ok({ token: await issueToken(config.secret) });
}

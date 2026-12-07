/** Aman dipakai di server maupun middleware (hanya Web Crypto, tanpa modul Node). */
export const AUTH_HEADER = 'x-bot-token';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const encoder = new TextEncoder();

export interface AuthConfig {
    username: string;
    password: string;
    secret: string;
}

/** Null bila salah satu dari tiga variabel .env.local belum diisi. */
export function authConfig(): AuthConfig | null {
    const username = process.env.BOT_USERNAME ?? '';
    const password = process.env.BOT_PASSWORD ?? '';
    const secret = process.env.BOT_AUTH_SECRET ?? '';
    if (!username || !password || !secret) return null;
    return { username, password, secret };
}

async function sign(secret: string, message: string): Promise<string> {
    const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
    return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Perbandingan waktu-tetap supaya panjang kecocokan tidak bocor lewat waktu respons. */
function safeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

export async function credentialsMatch(config: AuthConfig, username: string, password: string): Promise<boolean> {
    const [givenUser, wantedUser, givenPass, wantedPass] = await Promise.all([
        sign(config.secret, `u:${username}`),
        sign(config.secret, `u:${config.username}`),
        sign(config.secret, `p:${password}`),
        sign(config.secret, `p:${config.password}`),
    ]);
    const userOk = safeEqual(givenUser, wantedUser);
    const passOk = safeEqual(givenPass, wantedPass);
    return userOk && passOk;
}

export async function issueToken(secret: string, now: number = Date.now()): Promise<string> {
    const expires = now + TOKEN_TTL_MS;
    return `${expires}.${await sign(secret, `bot-auth:${expires}`)}`;
}

export async function verifyToken(secret: string, token: string | null, now: number = Date.now()): Promise<boolean> {
    if (!token) return false;
    const dot = token.indexOf('.');
    if (dot < 1) return false;
    const expires = Number(token.slice(0, dot));
    if (!Number.isFinite(expires) || expires < now) return false;
    const expected = await sign(secret, `bot-auth:${expires}`);
    return safeEqual(expected, token.slice(dot + 1));
}

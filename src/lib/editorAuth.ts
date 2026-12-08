// Khusus server: login kedua untuk halaman Editor. Kunci dan akun terpisah dari login bot (BOT_*).
import { createHmac, timingSafeEqual } from 'crypto';

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const TOKEN_REGEX = /^(\d{10,16})\.([0-9a-f]{64})$/;

export interface EditorAuthConfig {
    username: string;
    password: string;
    secret: string;
}

export type EditorAuthResult = { ok: true; config: EditorAuthConfig } | { ok: false; message: string };

/** Membaca EDITOR_* dari .env.local; ditolak bila kosong atau sama dengan BOT_*. */
export function editorAuthConfig(): EditorAuthResult {
    const username = process.env.EDITOR_USERNAME ?? '';
    const password = process.env.EDITOR_PASSWORD ?? '';
    const secret = process.env.EDITOR_AUTH_SECRET ?? '';
    if (!username || !password || !secret) {
        return {
            ok: false,
            message:
                'Login editor belum diatur di server. Isi EDITOR_USERNAME, EDITOR_PASSWORD, dan EDITOR_AUTH_SECRET di .env.local lalu jalankan ulang server.',
        };
    }
    const sameAsBot =
        username === (process.env.BOT_USERNAME ?? '') ||
        password === (process.env.BOT_PASSWORD ?? '') ||
        secret === (process.env.BOT_AUTH_SECRET ?? '');
    if (sameAsBot) {
        return {
            ok: false,
            message:
                'Akun editor harus berbeda dari login bot. EDITOR_USERNAME, EDITOR_PASSWORD, dan EDITOR_AUTH_SECRET tidak boleh sama dengan BOT_USERNAME, BOT_PASSWORD, dan BOT_AUTH_SECRET.',
        };
    }
    return { ok: true, config: { username, password, secret } };
}

const mac = (secret: string, message: string): Buffer => createHmac('sha256', secret).update(message, 'utf8').digest();

/** Perbandingan waktu-tetap; kedua sisi selalu digest 32 byte. */
export function editorCredentialsMatch(config: EditorAuthConfig, username: string, password: string): boolean {
    const userOk = timingSafeEqual(mac(config.secret, `u:${username}`), mac(config.secret, `u:${config.username}`));
    const passOk = timingSafeEqual(mac(config.secret, `p:${password}`), mac(config.secret, `p:${config.password}`));
    return userOk && passOk;
}

export function issueEditorToken(secret: string, now: number = Date.now()): { token: string; expiresAt: number } {
    const expiresAt = now + TOKEN_TTL_MS;
    return { token: `${expiresAt}.${mac(secret, `editor-auth:${expiresAt}`).toString('hex')}`, expiresAt };
}

export function verifyEditorToken(secret: string, token: string, now: number = Date.now()): boolean {
    const match = TOKEN_REGEX.exec(token);
    if (!match) return false;
    const expiresAt = Number(match[1]);
    if (!Number.isSafeInteger(expiresAt) || expiresAt < now) return false;
    return timingSafeEqual(mac(secret, `editor-auth:${expiresAt}`), Buffer.from(match[2], 'hex'));
}

import { errorMessage } from './errorMessage';
import { getByPath, setByPath } from './jsonPath';
import { listRequests, readCollection } from './postmanCollection';
import { readEnvVars, upsertEnvVars } from './postmanEnv';
import { playCollection } from './postmanRun';
import { HttpError } from './response';
import type {
    BotConfig,
    PostmanEnvName,
    PostmanField,
    PostmanLoginAccount,
    PostmanLoginConfig,
    PostmanLoginMap,
    PostmanLoginNeed,
    PostmanLoginResponse,
    PostmanOverride,
    PostmanRequestInfo,
} from './types';

type LoginResult = Omit<PostmanLoginResponse, 'success'>;

/** Request, field body, dan pemetaan respons yang dipakai untuk satu akun. */
interface LoginSpec {
    requestKey: string;
    requestName: string;
    identityField: string;
    passwordField: string;
    maps: PostmanLoginMap[];
}

const envLabel = (name: PostmanEnvName): string => (name === 'production' ? 'Production' : 'Local');

/**
 * Akun yang dipakai: yang namanya diminta, atau (bila tidak disebut) akun pertama.
 * Pengaturan lama tanpa daftar akun memakai variabel identity dan password apa adanya.
 */
function pickAccount(login: PostmanLoginConfig, accountName: string | undefined): PostmanLoginAccount {
    const accounts = login.accounts ?? [];
    if (accountName !== undefined) {
        const hit = accounts.find((a) => a.name === accountName);
        if (!hit) throw new HttpError(404, `Akun login "${accountName}" tidak ada di Pengaturan login.`);
        return hit;
    }
    const first = accounts[0];
    if (first) return first;
    return {
        name: '',
        identityVar: login.identity.envVar,
        passwordVar: login.password.envVar,
    };
}

/**
 * Request dan field yang dipakai akun. Akun dengan request khusus memakai isian miliknya sendiri,
 * akun lain memakai pengaturan bawaan. Pemetaan respons ke env milik akun dipakai bila terisi
 * (untuk akun mana pun); bila kosong jatuh ke pemetaan bawaan.
 */
function specOf(login: PostmanLoginConfig, account: PostmanLoginAccount): LoginSpec {
    const maps = account.maps && account.maps.length > 0 ? account.maps : login.maps;
    if (account.requestKey !== undefined && account.requestKey !== '') {
        return {
            requestKey: account.requestKey,
            requestName: account.requestName ?? '',
            identityField: account.identityField ?? '',
            passwordField: account.passwordField ?? '',
            maps,
        };
    }
    return {
        requestKey: login.requestKey,
        requestName: login.requestName,
        identityField: login.identity.field,
        passwordField: login.password.field,
        maps,
    };
}

/** Salinan body request login dengan isian identitas dan password diambil dari env milik akun terpilih. */
function buildLoginOverride(
    info: PostmanRequestInfo,
    spec: LoginSpec,
    account: PostmanLoginAccount,
    env: Map<string, string>,
): PostmanOverride {
    const inputs = [{ field: spec.passwordField, envVar: account.passwordVar }];
    if (spec.identityField !== '') inputs.unshift({ field: spec.identityField, envVar: account.identityVar });
    const values = inputs.map((i) => ({ field: i.field, value: env.get(i.envVar) ?? '' }));

    if (info.mode === 'raw') {
        let body: unknown;
        try {
            body = JSON.parse(info.raw);
        } catch {
            throw new HttpError(400, 'Body request login (raw) bukan JSON valid, jadi tidak bisa diisi otomatis.');
        }
        if (typeof body !== 'object' || body === null) {
            throw new HttpError(400, 'Body request login (raw) harus berupa objek JSON.');
        }
        try {
            for (const v of values) setByPath(body as Record<string, unknown>, v.field, v.value);
        } catch (err: unknown) {
            throw new HttpError(400, errorMessage(err, 'Nama field login tidak valid.'));
        }
        return { key: info.key, mode: 'raw', fields: [], raw: JSON.stringify(body, null, 2) };
    }

    const fields: PostmanField[] = info.fields.map((f) => ({ ...f }));
    for (const v of values) {
        const hit = fields.find((f) => f.kind === 'text' && f.key === v.field);
        if (hit) {
            hit.value = v.value;
            hit.enabled = true;
        } else {
            fields.push({
                key: v.field,
                kind: 'text',
                value: v.value,
                filePath: '',
                fileName: '',
                enabled: true,
                needsUpload: false,
            });
        }
    }
    return { key: info.key, mode: info.mode, fields, raw: '' };
}

/**
 * Jalankan request login memakai env `envName` dan akun `accountName` (kosong = akun pertama),
 * lalu tulis nilai respons yang dipetakan ke env itu.
 * `dryRun` hanya mengambil contoh respons (tidak menulis env).
 */
export async function runLogin(
    config: BotConfig,
    tabId: string,
    envName: PostmanEnvName,
    login: PostmanLoginConfig,
    dryRun: boolean,
    accountName?: string,
): Promise<LoginResult> {
    const label = envLabel(envName);
    const account = pickAccount(login, accountName);
    const spec = specOf(login, account);
    const env = new Map(
        (await readEnvVars(tabId, envName)).filter((v) => v.enabled).map((v): [string, string] => [v.key, v.value]),
    );

    const needs: PostmanLoginNeed[] = [];
    if (spec.identityField !== '' && !env.get(account.identityVar)) {
        needs.push({ kind: 'identity', envVar: account.identityVar });
    }
    if (!env.get(account.passwordVar)) needs.push({ kind: 'password', envVar: account.passwordVar });
    if (needs.length > 0) {
        const forWho = account.name === '' ? '' : ` untuk akun "${account.name}"`;
        return {
            loggedIn: false,
            needs,
            message: `Isi dulu ${needs.map((n) => n.envVar).join(', ')} di env ${label}${forWho}.`,
        };
    }
    if (!dryRun && spec.maps.length === 0) {
        throw new HttpError(400, 'Belum ada pemetaan respons ke env. Atur dulu di Pengaturan login.');
    }

    const collection = await readCollection(config.repoBe, login.postmanRelPath);
    const info = (await listRequests(collection)).find((r) => r.key === spec.requestKey);
    // Key hanya indeks: pastikan request di posisi itu masih request login yang sama sebelum dikirim.
    if (!info || info.name !== spec.requestName) {
        const forWho = account.name !== '' && spec.requestKey !== login.requestKey ? ` untuk akun "${account.name}"` : '';
        throw new HttpError(
            409,
            `Request login "${spec.requestName}"${forWho} tidak ada lagi di posisi yang sama di collection. Atur ulang Pengaturan login.`,
        );
    }

    const override = buildLoginOverride(info, spec, account, env);
    const play = await playCollection(config, login.postmanRelPath, [override], {
        targetKey: spec.requestKey,
        envName,
    });
    const step = play.steps.find((s) => s.key === spec.requestKey) ?? play.steps[0];

    if (!step) return { loggedIn: false, message: 'Request login tidak terkirim.' };
    if (step.error || step.status === null) {
        return {
            loggedIn: false,
            status: null,
            message: step.error ?? 'Tidak ada respons dari server. Cek baseUrl dan apakah server sedang jalan.',
        };
    }

    const status = step.status;
    const body = step.responseBody;
    if (status < 200 || status >= 300) {
        return {
            loggedIn: false,
            status,
            responseBody: body,
            message: `Login gagal (status ${status}). Cek identitas dan password di env ${label}.`,
        };
    }
    if (step.bodyTruncated) {
        return { loggedIn: false, status, message: 'Respons login terlalu panjang dan terpotong, jadi tidak bisa dibaca.' };
    }

    let json: unknown;
    try {
        json = JSON.parse(body);
    } catch {
        return { loggedIn: false, status, responseBody: body, message: 'Respons login bukan JSON.' };
    }

    if (dryRun) return { status, responseBody: body, message: 'Contoh respons login diambil.' };

    const changes: Record<string, string> = {};
    const missing: string[] = [];
    for (const m of spec.maps) {
        const value = getByPath(json, m.path);
        const usable = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
        if (usable && String(value) !== '') changes[m.envVar] = String(value);
        else missing.push(m.path);
    }

    if (Object.keys(changes).length === 0) {
        return {
            loggedIn: false,
            status,
            responseBody: body,
            missing,
            message: 'Login terkirim, tetapi path respons yang dipetakan tidak ditemukan. Cek Pengaturan login.',
        };
    }

    const applied = await upsertEnvVars(changes, tabId, envName);
    const who = account.name === '' ? '' : ` sebagai "${account.name}"`;
    return {
        loggedIn: true,
        status,
        applied,
        missing,
        message: `Login berhasil${who}. Tersimpan ke env ${label}: ${applied.join(', ')}.`,
    };
}

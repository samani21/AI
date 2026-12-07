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
    PostmanLoginConfig,
    PostmanLoginNeed,
    PostmanLoginResponse,
    PostmanOverride,
    PostmanRequestInfo,
} from './types';

type LoginResult = Omit<PostmanLoginResponse, 'success'>;

const envLabel = (name: PostmanEnvName): string => (name === 'production' ? 'Production' : 'Local');

/** Salinan body request login dengan isian identitas dan password diambil dari env. */
function buildLoginOverride(
    info: PostmanRequestInfo,
    login: PostmanLoginConfig,
    env: Map<string, string>,
): PostmanOverride {
    const inputs = [login.password];
    if (login.identity.field !== '') inputs.unshift(login.identity);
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
 * Jalankan request login memakai env `envName`, lalu tulis nilai respons yang dipetakan ke env itu.
 * `dryRun` hanya mengambil contoh respons (tidak menulis env).
 */
export async function runLogin(
    config: BotConfig,
    tabId: string,
    envName: PostmanEnvName,
    login: PostmanLoginConfig,
    dryRun: boolean,
): Promise<LoginResult> {
    const label = envLabel(envName);
    const env = new Map(
        (await readEnvVars(tabId, envName)).filter((v) => v.enabled).map((v): [string, string] => [v.key, v.value]),
    );

    const needs: PostmanLoginNeed[] = [];
    if (login.identity.field !== '' && !env.get(login.identity.envVar)) {
        needs.push({ kind: 'identity', envVar: login.identity.envVar });
    }
    if (!env.get(login.password.envVar)) needs.push({ kind: 'password', envVar: login.password.envVar });
    if (needs.length > 0) {
        return { loggedIn: false, needs, message: `Isi dulu ${needs.map((n) => n.envVar).join(', ')} di env ${label}.` };
    }
    if (!dryRun && login.maps.length === 0) {
        throw new HttpError(400, 'Belum ada pemetaan respons ke env. Atur dulu di Pengaturan login.');
    }

    const collection = await readCollection(config.repoBe, login.postmanRelPath);
    const info = (await listRequests(collection)).find((r) => r.key === login.requestKey);
    // Key hanya indeks: pastikan request di posisi itu masih request login yang sama sebelum dikirim.
    if (!info || info.name !== login.requestName) {
        throw new HttpError(
            409,
            `Request login "${login.requestName}" tidak ada lagi di posisi yang sama di collection. Atur ulang Pengaturan login.`,
        );
    }

    const override = buildLoginOverride(info, login, env);
    const play = await playCollection(config, login.postmanRelPath, [override], {
        targetKey: login.requestKey,
        envName,
    });
    const step = play.steps.find((s) => s.key === login.requestKey) ?? play.steps[0];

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
    for (const m of login.maps) {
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
    return {
        loggedIn: true,
        status,
        applied,
        missing,
        message: `Login berhasil. Tersimpan ke env ${label}: ${applied.join(', ')}.`,
    };
}

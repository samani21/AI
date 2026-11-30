import type { PostmanEnvVar } from './types';

interface RawVar {
    key?: unknown;
    value?: unknown;
    sessionValue?: unknown;
    enabled?: unknown;
    secret?: unknown;
    type?: unknown;
}

/** Ambil nilai saat ini (sessionValue) lebih dulu, lalu nilai awal (value). */
function pickValue(v: RawVar): string {
    for (const candidate of [v.sessionValue, v.value]) {
        if (candidate !== undefined && candidate !== null && String(candidate) !== '') return String(candidate);
    }
    return '';
}

/** Terima array variabel Postman atau file environment ({ values: [...] }). */
export function parseEnvImport(text: string): PostmanEnvVar[] {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('Teks bukan JSON yang valid.');
    }

    const list = Array.isArray(data) ? data : (data as { values?: unknown } | null)?.values;
    if (!Array.isArray(list)) throw new Error('Format env tidak dikenali. Tempel array variabel atau file environment Postman.');

    const map = new Map<string, PostmanEnvVar>();
    for (const item of list as RawVar[]) {
        const key = typeof item.key === 'string' ? item.key.trim() : '';
        if (!key) continue;
        map.set(key, {
            key,
            value: pickValue(item),
            secret: item.secret === true || item.type === 'secret',
            enabled: item.enabled !== false,
        });
    }
    return [...map.values()];
}

/**
 * Gabungkan hasil impor ke daftar saat ini. Nilai impor kosong tidak menghapus isi lama.
 * Variabel baru ditaruh di atas, variabel lama tetap di posisinya.
 */
export function mergeImported(current: PostmanEnvVar[], incoming: PostmanEnvVar[]): PostmanEnvVar[] {
    const existing = new Map(current.map((v) => [v.key, v]));
    const updated = new Map<string, PostmanEnvVar>();
    const fresh: PostmanEnvVar[] = [];

    for (const inc of incoming) {
        const old = existing.get(inc.key);
        const merged = { ...inc, value: inc.value === '' && old ? old.value : inc.value };
        if (old) updated.set(inc.key, merged);
        else fresh.push(merged);
    }
    return [...fresh, ...current.map((v) => updated.get(v.key) ?? v)];
}
import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { runNewmanDetailed } from './newmanRunner';
import { ITEM_ID_PREFIX, UPLOAD_DIR, injectVariables, loadWithOverrides, prepareRun } from './postmanCollection';
import { activeEnvTabId, mergeWithConfig, readEnvVars, upsertEnvVars } from './postmanEnv';
import { resolveInside } from './safePath';
import type {
    BotConfig,
    PostmanEnvName,
    PostmanEnvVar,
    PostmanOverride,
    PostmanPlayResult,
    PostmanSummary,
} from './types';

export interface PlayOptions {
    /** Key folder/request di collection (mis. "3/1"). Kosong = seluruh collection. */
    targetKey?: string;
    /** Simpan variabel yang diubah script ke env tab project ini. */
    persistVars?: boolean;
    /** Env yang dipakai (bawaan: local). Production tidak memakai nilai bawaan Pengaturan. */
    envName?: PostmanEnvName;
}

async function persistChangedVars(
    injected: PostmanEnvVar[],
    finals: Record<string, string>,
    tabId: string,
    envName: PostmanEnvName,
): Promise<string[]> {
    const before = new Map(injected.map((v) => [v.key, v.value]));
    const changes: Record<string, string> = {};
    for (const [key, value] of Object.entries(finals)) {
        if (value !== '' && before.get(key) !== value) changes[key] = value;
    }
    return Object.keys(changes).length > 0 ? upsertEnvVars(changes, tabId, envName) : [];
}

/**
 * Jalankan collection (atau satu folder/request) dengan env tab project aktif.
 * Env local ditambah nilai bawaan Pengaturan; env production hanya memakai isinya sendiri.
 * Collection asli tidak disentuh: Newman menjalankan salinan sementara.
 */
export async function playCollection(
    config: BotConfig,
    relPath: string,
    overrides: PostmanOverride[] = [],
    options: PlayOptions = {},
): Promise<PostmanPlayResult> {
    const { targetKey, persistVars = false, envName = 'local' } = options;

    // Edit di luar target tidak ikut diproses (mis. field file yang belum diunggah di request lain).
    const scoped = targetKey
        ? overrides.filter((o) => o.key === targetKey || o.key.startsWith(`${targetKey}/`))
        : overrides;

    // Tab dipatok sekali di awal: env yang dibaca dan env yang ditulis ulang selalu milik tab yang sama.
    const tabId = await activeEnvTabId();

    const collection = await loadWithOverrides(config.repoBe, relPath, scoped);
    const vars = mergeWithConfig(config, await readEnvVars(tabId, envName), envName === 'local');
    injectVariables(collection, vars);
    const { collection: runnable, keys } = prepareRun(collection, targetKey);

    const runPath = resolveInside(config.repoBe, `${UPLOAD_DIR}/_run-${randomUUID()}.postman_collection.json`);
    await fs.mkdir(path.dirname(runPath), { recursive: true });
    await fs.writeFile(runPath, JSON.stringify(runnable), 'utf-8');

    let outcome;
    try {
        outcome = await runNewmanDetailed(runPath, []);
    } finally {
        await fs.rm(runPath, { force: true });
    }

    const steps = outcome.steps.map((s, i) => ({
        ...s,
        key: s.key.startsWith(ITEM_ID_PREFIX) ? s.key.slice(ITEM_ID_PREFIX.length) : (keys[i] ?? ''),
    }));
    const changedVars = persistVars ? await persistChangedVars(vars, outcome.variables, tabId, envName) : [];

    return { summary: outcome.summary, steps, changedVars };
}

/** Dipakai Orkestrator (BE_POSTMAN): hasil ringkas saja, selalu env local. */
export async function runCollectionWithEnv(
    config: BotConfig,
    relPath: string,
    overrides: PostmanOverride[] = [],
): Promise<PostmanSummary> {
    return (await playCollection(config, relPath, overrides)).summary;
}

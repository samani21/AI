import fs from 'fs/promises';
import path from 'path';
import { runNewmanCollection } from './newmanRunner';
import { UPLOAD_DIR, injectVariables, loadWithOverrides } from './postmanCollection';
import { mergeWithConfig, readEnvVars } from './postmanEnv';
import { resolveInside } from './safePath';
import type { BotConfig, PostmanOverride, PostmanSummary } from './types';

/**
 * Jalankan koleksi dengan env tersimpan (postman-env.json) + nilai bawaan Pengaturan.
 * Koleksi asli tidak disentuh: Newman menjalankan salinan sementara.
 */
export async function runCollectionWithEnv(
    config: BotConfig,
    relPath: string,
    overrides: PostmanOverride[] = [],
): Promise<PostmanSummary> {
    const collection = await loadWithOverrides(config.repoBe, relPath, overrides);
    injectVariables(collection, mergeWithConfig(config, await readEnvVars()));

    const runPath = resolveInside(
        config.repoBe,
        `${UPLOAD_DIR}/_run-${Date.now()}.postman_collection.json`,
    );
    await fs.mkdir(path.dirname(runPath), { recursive: true });
    await fs.writeFile(runPath, JSON.stringify(collection), 'utf-8');

    try {
        return await runNewmanCollection(runPath, []);
    } finally {
        await fs.rm(runPath, { force: true });
    }
}
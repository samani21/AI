// Khusus server: baca/tulis bot-config.json.
import fs from 'fs/promises';
import path from 'path';
import { sanitizeConfig } from './configSanitize';
import { DEFAULT_CONFIG } from './defaultConfig';
import { migrateLegacy, withDerivedFields } from './repoDefaults';
import type { BotConfig } from './types';

const CONFIG_PATH = path.join(process.cwd(), 'bot-config.json');

export async function readBotConfig(): Promise<BotConfig> {
    try {
        const raw = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf-8')) as Record<string, unknown>;
        const source = Array.isArray(raw.repos) ? raw : { ...raw, ...migrateLegacy(raw) };
        return sanitizeConfig(source, DEFAULT_CONFIG);
    } catch {
        return withDerivedFields({ ...DEFAULT_CONFIG });
    }
}

/** Hanya field asli yang disimpan; field turunan dihitung ulang saat dibaca. */
function toPersisted(config: BotConfig) {
    return {
        setupDone: config.setupDone,
        project: config.project,
        repos: config.repos,
        features: config.features,
        tokenAdmin: config.tokenAdmin,
        tokenPlayer: config.tokenPlayer,
        tokenStorageKey: config.tokenStorageKey,
    };
}

export async function updateBotConfig(input: unknown): Promise<BotConfig> {
    const current = await readBotConfig();
    const updated = sanitizeConfig(input, current);
    await fs.writeFile(CONFIG_PATH, JSON.stringify(toPersisted(updated), null, 2), 'utf-8');
    return updated;
}
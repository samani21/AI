// Khusus server: baca/tulis bot-config.json.
import fs from 'fs/promises';
import path from 'path';
import { DEFAULT_CONFIG } from './defaultConfig';
import type { BotConfig } from './types';

const CONFIG_PATH = path.join(process.cwd(), 'bot-config.json');
const CONFIG_KEYS = Object.keys(DEFAULT_CONFIG) as (keyof BotConfig)[];

export async function readBotConfig(): Promise<BotConfig> {
    try {
        const raw = await fs.readFile(CONFIG_PATH, 'utf-8');
        return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
        return { ...DEFAULT_CONFIG };
    }
}

/** Hanya key yang dikenal & bertipe string yang diterima. */
export async function updateBotConfig(input: Partial<BotConfig>): Promise<BotConfig> {
    const current = await readBotConfig();
    const updated: BotConfig = { ...current };
    for (const key of CONFIG_KEYS) {
        const value = input[key];
        if (typeof value === 'string') updated[key] = value;
    }
    await fs.writeFile(CONFIG_PATH, JSON.stringify(updated, null, 2), 'utf-8');
    return updated;
}

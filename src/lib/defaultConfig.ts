import type { BotConfig } from './types';

export const DEFAULT_CONFIG: BotConfig = {
    setupDone: false,
    project: '',
    repos: [],
    features: { postman: false, chrome: false },
    tokenAdmin: '',
    tokenPlayer: '',
    tokenStorageKey: '',
    repoBe: '',
    repoFe: '',
    baseUrl: '',
    feUrl: '',
};
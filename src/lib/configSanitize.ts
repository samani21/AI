import { AUDIT_RULE_IDS } from './auditRules';
import { slugify, uniqueId, withDerivedFields } from './repoDefaults';
import type { BotConfig, FeatureFlags, RepoConfig, RepoRole } from './types';

const ID_REGEX = /^[a-z][a-z0-9-]{1,23}$/;
const LOG_FILE_REGEX = /^[\w.-]+\.md$/;
const ROLES: RepoRole[] = ['backend', 'frontend', 'other'];
const MAX_REPOS = 8;

/** Perintah cek dari config: hanya npm/pnpm/yarn/bun/npx + argumen sederhana, tanpa metakarakter shell. */
export const COMMAND_REGEX = /^(?:npm|pnpm|yarn|bun|npx)(?: [\w:@./=-]+)+$/;
export const isSafeCommand = (cmd: string): boolean => cmd.length <= 120 && COMMAND_REGEX.test(cmd);

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanPrefix(v: unknown): string | null {
    if (typeof v !== 'string') return null;
    const p = v.trim().replace(/\\/g, '/').replace(/^(?:\.\/|\/)+/, '');
    if (!p || p.length > 120 || p.split('/').includes('..')) return null;
    return p;
}

const unique = (list: string[]): string[] => [...new Set(list)];

function sanitizeRepo(item: Record<string, unknown>, taken: string[]): RepoConfig {
    const name = text(item.name, 60);
    const rawId = text(item.id, 24).toLowerCase();
    const id =
        ID_REGEX.test(rawId) && rawId !== 'postman' && !taken.includes(rawId)
            ? rawId
            : uniqueId(name || rawId || 'repo', taken);

    const role = ROLES.find((r) => r === item.role) ?? 'other';
    const prefixes = Array.isArray(item.prefixes)
        ? unique(item.prefixes.map(cleanPrefix).filter((p): p is string => p !== null)).slice(0, 60)
        : [];
    const checkCommands = Array.isArray(item.checkCommands)
        ? item.checkCommands
            .map((c) => text(c, 120))
            .filter(isSafeCommand)
            .slice(0, 6)
        : [];
    const logFile = text(item.testLogFile, 60);
    const auditRules = Array.isArray(item.auditRules)
        ? unique(item.auditRules.filter((r): r is string => typeof r === 'string' && AUDIT_RULE_IDS.includes(r)))
        : [];

    return {
        id,
        name: name || slugify(id),
        path: text(item.path, 300),
        role,
        prefixes,
        checkCommands,
        devUrl: text(item.devUrl, 300),
        testLogFile: LOG_FILE_REGEX.test(logFile) ? logFile : '',
        auditRules,
    };
}

function sanitizeRepos(input: unknown[]): RepoConfig[] {
    const repos: RepoConfig[] = [];
    for (const item of input.slice(0, MAX_REPOS)) {
        if (!isRecord(item)) continue;
        repos.push(sanitizeRepo(item, repos.map((r) => r.id)));
    }
    return repos;
}

function sanitizeFeatures(input: unknown, base: FeatureFlags): FeatureFlags {
    if (!isRecord(input)) return base;
    return {
        postman: typeof input.postman === 'boolean' ? input.postman : base.postman,
        chrome: typeof input.chrome === 'boolean' ? input.chrome : base.chrome,
    };
}

/** Hanya key yang dikenal yang diterima; field turunan selalu dihitung ulang. */
export function sanitizeConfig(input: unknown, base: BotConfig): BotConfig {
    const src = isRecord(input) ? input : {};
    const repos = Array.isArray(src.repos) ? sanitizeRepos(src.repos) : base.repos;
    const setupDone = typeof src.setupDone === 'boolean' ? src.setupDone : base.setupDone;

    return withDerivedFields({
        ...base,
        setupDone: setupDone && repos.length > 0,
        project: typeof src.project === 'string' ? text(src.project, 80) : base.project,
        repos,
        features: sanitizeFeatures(src.features, base.features),
        tokenAdmin: typeof src.tokenAdmin === 'string' ? src.tokenAdmin : base.tokenAdmin,
        tokenPlayer: typeof src.tokenPlayer === 'string' ? src.tokenPlayer : base.tokenPlayer,
        tokenStorageKey:
            typeof src.tokenStorageKey === 'string' ? text(src.tokenStorageKey, 80) : base.tokenStorageKey,
    });
}
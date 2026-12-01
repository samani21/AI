import type { BotConfig, RepoConfig, RepoRole, RepoStack } from './types';

export const REPO_ROLES: { value: RepoRole; label: string }[] = [
    { value: 'backend', label: 'Backend' },
    { value: 'frontend', label: 'Frontend' },
    { value: 'other', label: 'Lainnya' },
];

export const REPO_STACKS: { value: RepoStack; label: string }[] = [
    { value: 'node', label: 'Node / TypeScript' },
    { value: 'laravel', label: 'Laravel' },
    { value: 'php', label: 'PHP lain' },
    { value: 'other', label: 'Lainnya' },
];

/** Saran perintah cek per stack (tombol tambah cepat di editor repo). Semuanya lolos isSafeCommand. */
export const COMMAND_PRESETS: Record<RepoStack, string[]> = {
    node: ['npm run typecheck', 'npm run lint', 'npm run build', 'npm test', 'npx tsc --noEmit'],
    laravel: [
        'php artisan test',
        'php vendor/bin/pint --test',
        'php vendor/bin/phpstan analyse',
        'php artisan route:list',
        'composer validate --strict',
        'composer audit',
    ],
    php: ['php vendor/bin/phpunit', 'composer validate --strict', 'composer audit'],
    other: [],
};

export const DEFAULT_PROMPT_FILE = 'PROMPT-REPO.md';

// Kelas Tailwind ditulis utuh supaya terdeteksi saat build.
export const ROLE_TEXT: Record<RepoRole, string> = {
    backend: 'text-be',
    frontend: 'text-fe',
    other: 'text-pm',
};
export const ROLE_BADGE: Record<RepoRole, string> = {
    backend: 'bg-be/15 text-be',
    frontend: 'bg-fe/15 text-fe',
    other: 'bg-pm/15 text-pm',
};
export const ROLE_DOT: Record<RepoRole, string> = {
    backend: 'bg-be',
    frontend: 'bg-fe',
    other: 'bg-pm',
};
export const POSTMAN_BADGE = 'bg-sun/15 text-sun';

export const LEGACY_BE_PREFIXES = [
    'src/config/',
    'src/routes/',
    'src/schemas/',
    'src/services/',
    'src/sockets/',
    'scripts/',
    'prisma/',
    'src/server.ts',
];
export const LEGACY_FE_PREFIXES = [
    'src/app/',
    'src/components/',
    'src/features/',
    'src/lib/',
    'src/types/',
    'src/utils/',
    'public/',
    'src/middleware.ts',
];

export function slugify(input: string): string {
    const base = input
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const withLetter = /^[a-z]/.test(base) ? base : `r-${base}`;
    const slug = withLetter.slice(0, 24).replace(/-+$/, '');
    return slug.length >= 2 ? slug : 'repo';
}

export function uniqueId(base: string, taken: string[]): string {
    const root = slugify(base);
    if (!taken.includes(root) && root !== 'postman') return root;
    for (let n = 2; n < 100; n++) {
        const candidate = `${root.slice(0, 20)}-${n}`;
        if (!taken.includes(candidate)) return candidate;
    }
    return `${root.slice(0, 16)}-${Date.now() % 100000}`;
}

export function emptyRepo(id: string, role: RepoRole = 'other'): RepoConfig {
    return {
        id,
        name: '',
        path: '',
        role,
        stack: 'other',
        prefixes: [],
        checkCommands: [],
        devUrl: '',
        testLogFile: 'PENGUJIAN.md',
        auditRules: [],
        focusFile: '',
        promptFile: DEFAULT_PROMPT_FILE,
    };
}

export const backendRepoOf = (config: BotConfig): RepoConfig | undefined =>
    config.repos.find((r) => r.role === 'backend') ?? config.repos[0];

/** Mengisi field turunan (kompatibilitas Postman) dari repos[]. */
export function withDerivedFields(config: BotConfig): BotConfig {
    const be = backendRepoOf(config);
    const fe = config.repos.find((r) => r.role === 'frontend');
    return {
        ...config,
        repoBe: be?.path ?? '',
        repoFe: fe?.path ?? '',
        baseUrl: be?.devUrl ?? '',
        feUrl: fe?.devUrl ?? '',
    };
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Ubah bot-config.json lama (repoBe/repoFe) menjadi bentuk baru. */
export function migrateLegacy(raw: Record<string, unknown>): Partial<BotConfig> {
    const repoBe = text(raw.repoBe).trim();
    const repoFe = text(raw.repoFe).trim();
    if (!repoBe && !repoFe) return {};

    const repos: RepoConfig[] = [];
    if (repoBe) {
        repos.push({
            id: 'be',
            name: 'Backend',
            path: repoBe,
            role: 'backend',
            stack: 'node',
            prefixes: LEGACY_BE_PREFIXES,
            checkCommands: ['npm run typecheck'],
            devUrl: text(raw.baseUrl),
            testLogFile: 'PENGUJIAN.md',
            auditRules: [],
            focusFile: '',
            promptFile: DEFAULT_PROMPT_FILE,
        });
    }
    if (repoFe) {
        repos.push({
            id: 'fe',
            name: 'Frontend',
            path: repoFe,
            role: 'frontend',
            stack: 'node',
            prefixes: LEGACY_FE_PREFIXES,
            checkCommands: ['npm run typecheck', 'npm run lint'],
            devUrl: text(raw.feUrl),
            testLogFile: 'PENGUJIANPANEL.md',
            auditRules: ['rule-1', 'rule-2', 'rule-3', 'rule-4'],
            focusFile: '',
            promptFile: DEFAULT_PROMPT_FILE,
        });
    }

    return {
        setupDone: true,
        project: 'Media Pixel',
        repos,
        features: { postman: true, chrome: true },
        tokenStorageKey: 'pixel_admin_token',
    };
}
import { SEED_COMMAND_REGEX } from './claudeParser';
import { isSafeCommand } from './configSanitize';
import type { RunnerResponse } from './types';

/** Respons mode TEST di /api/test-runner. `passed` terisi hanya bila perintah benar-benar dijalankan. */
export interface TestRunResponse extends RunnerResponse {
    passed?: boolean;
}

export interface StepPlan {
    /** Perintah yang boleh dijalankan tombol Play, berurutan. Kosong bila langkah bukan perintah atau ditolak. */
    commands: string[];
    /** Alasan Play dinonaktifkan; null bila langkah memang bukan perintah terminal. */
    blocked: string | null;
}

export const MAX_TEST_COMMANDS = 6;

const MIXED_REASON =
    'Langkah ini memuat tindakan manual selain perintah, jadi Play dinonaktifkan supaya tidak menandai lulus tanpa dicek.';

const LANGKAH_LINE = /^\s*-?\s*Langkah:\s*(.*)$/im;
const COMMAND_START = /^(?:npm|pnpm|yarn|bun|npx|php|composer)(?:\s|$)/;
const CONNECTORS = /\b(?:jalankan|lalu|kemudian|dan|then|and)\b/gi;
const MANUAL_WORDS = /\b(?:lalu|kemudian|dan|atau|cek|buka|periksa|pastikan|hasil|then|and)\b/i;

/** Argumen yang menandakan proses berjalan terus (server, watch). */
const LONG_RUNNING = /^(?:--?)?(?:dev|serve|start|watch|watchall|preview|storybook)(?::[\w-]+)?$/i;

/** Subperintah php artisan yang berjalan terus atau mengubah data/rahasia. */
const ARTISAN_BLOCKED =
    /^(?:serve|tinker|queue:work|queue:listen|schedule:work|octane:start|reverb:start|horizon|pail|migrate|migrate:(?:install|refresh)|db:[\w:-]+|key:generate|jwt:secret)$/;

/** Subperintah npm/pnpm/yarn/bun yang mengubah dependensi atau menjalankan paket luar. */
const PM_BLOCKED = new Set([
    'install', 'i', 'add', 'remove', 'rm', 'uninstall', 'update', 'up', 'upgrade',
    'ci', 'publish', 'link', 'unlink', 'init', 'create', 'exec', 'dlx', 'x',
]);

const NPX_TOOLS = new Set(['tsc', 'tsx', 'eslint', 'vitest', 'jest', 'prettier', 'next']);
const NEXT_ALLOWED = new Set(['build', 'lint']);
const COMPOSER_ALLOWED = new Set([
    'validate', 'audit', 'test', 'dump-autoload', 'check-platform-reqs', 'diagnose', 'show', 'outdated',
]);

/** Null bila perintah boleh dijalankan Play; selain itu alasan penolakan. Dipakai di client dan server. */
export function checkRunnable(command: string): string | null {
    const cmd = command.trim();
    if (SEED_COMMAND_REGEX.test(cmd)) return null;
    if (!isSafeCommand(cmd)) return `Perintah tidak diizinkan: ${cmd}`;

    const tokens = cmd.split(' ');
    const [tool, sub = '', third = ''] = tokens;

    if (tokens.slice(1).some((t) => LONG_RUNNING.test(t))) {
        return `"${cmd}" berjalan terus (server atau watch), jadi tidak bisa dijalankan lewat Play.`;
    }

    if (tool === 'npm' || tool === 'pnpm' || tool === 'yarn' || tool === 'bun') {
        return PM_BLOCKED.has(sub) ? `"${cmd}" mengubah dependensi atau menjalankan paket luar, jadi tidak diizinkan.` : null;
    }
    if (tool === 'npx') {
        if (!NPX_TOOLS.has(sub)) return `npx ${sub} tidak ada di daftar alat yang boleh dijalankan Play.`;
        if (sub === 'next' && !NEXT_ALLOWED.has(third)) return 'npx next hanya boleh dengan build atau lint.';
        if (sub === 'vitest' && !tokens.includes('run')) return 'npx vitest harus memakai "run" supaya tidak masuk mode watch.';
        return null;
    }
    if (tool === 'php') {
        if (sub === 'artisan' && ARTISAN_BLOCKED.test(third)) {
            return `php artisan ${third} berjalan terus atau mengubah data, jadi tidak diizinkan.`;
        }
        return null;
    }
    if (tool === 'composer') {
        return COMPOSER_ALLOWED.has(sub) ? null : `composer ${sub} tidak ada di daftar yang boleh dijalankan Play.`;
    }
    return null;
}

/**
 * Baca baris Langkah sebuah uji dan tentukan perintah yang bisa di-Play.
 * Hanya langkah yang seluruhnya berisi perintah yang lolos; campuran dengan tindakan manual ditolak.
 */
export function planStepCommands(raw: string): StepPlan {
    const text = (LANGKAH_LINE.exec(raw)?.[1] ?? '').trim();
    if (!text) return { commands: [], blocked: null };

    const spans = [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
    let candidates: string[];

    if (spans.length > 0) {
        const commandLike = spans.filter((s) => COMMAND_START.test(s));
        if (commandLike.length === 0) return { commands: [], blocked: null };
        const rest = text
            .replace(/`[^`]*`/g, ' ')
            .replace(CONNECTORS, ' ')
            .replace(/[\s,;.:>+→-]+/g, ' ')
            .trim();
        if (commandLike.length < spans.length || rest !== '') return { commands: [], blocked: MIXED_REASON };
        candidates = commandLike;
    } else {
        const plain = text.replace(/^jalankan[:\s]+/i, '').replace(/[.;]+$/, '').trim();
        if (!COMMAND_START.test(plain)) return { commands: [], blocked: null };
        if (MANUAL_WORDS.test(plain)) return { commands: [], blocked: MIXED_REASON };
        candidates = [plain];
    }

    if (candidates.length > MAX_TEST_COMMANDS) {
        return { commands: [], blocked: `Terlalu banyak perintah dalam satu uji (maksimal ${MAX_TEST_COMMANDS}).` };
    }
    for (const c of candidates) {
        const reason = checkRunnable(c);
        if (reason) return { commands: [], blocked: reason };
    }
    return { commands: candidates, blocked: null };
}

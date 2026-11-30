import fs from 'fs/promises';
import { readBotConfig } from '@/lib/config';
import { errorMessage, fail, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';
import type { ParsedTestItem } from '@/lib/claudeParser';

function formatItem(item: ParsedTestItem): string {
    const check = item.passed === false ? '[ ]' : '[x]';
    const cleaned = item.raw.replace(/Lulus:\s*\[[^\]]*\]/i, `Lulus: ${check}`);
    return cleaned.includes('Lulus:') ? cleaned : `${cleaned}\n  - Lulus: ${check}`;
}

interface Section {
    id: string;
    tests: ParsedTestItem[];
}

function formatTestBlock(packageTitle: string, sections: Section[], untestedNotes: string): string {
    const lines: string[] = ['', `## Uji: ${packageTitle}`];
    for (const s of sections) lines.push(`### ${s.id.toUpperCase()}`, ...s.tests.map(formatItem));
    if (untestedNotes) lines.push('', '### Belum bisa diuji', untestedNotes);
    return lines.join('\n') + '\n';
}

interface WriteLogsBody {
    packageTitle: string;
    tests: Record<string, ParsedTestItem[]>;
    untestedNotes: string;
}

export async function POST(req: Request) {
    try {
        const { packageTitle, tests, untestedNotes } = (await req.json()) as WriteLogsBody;
        const config = await readBotConfig();

        // Hanya id repo yang dikenal di config yang diproses.
        const sections = config.repos
            .map((r) => ({ id: r.id, tests: Array.isArray(tests?.[r.id]) ? tests[r.id] : [] }))
            .filter((s) => s.tests.length > 0);
        const block = formatTestBlock(packageTitle, sections, untestedNotes);

        const targets = config.repos
            .filter((r) => r.path && r.testLogFile)
            .map((r) => resolveInside(r.path, r.testLogFile));
        if (targets.length === 0) {
            return fail('Belum ada repo dengan file catatan uji (atur di Pengaturan).', 400);
        }

        await Promise.all(targets.map((file) => fs.appendFile(file, block, 'utf-8')));
        return ok({ message: `Berhasil dicatat ke:\n${targets.map((t) => `- ${t}`).join('\n')}` });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menulis file catatan uji'));
    }
}
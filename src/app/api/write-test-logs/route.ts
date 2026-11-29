//src/app/api/write-test-logs/route.ts
import fs from 'fs/promises';
import path from 'path';
import { readBotConfig } from '@/lib/config';
import { errorMessage, fail, ok } from '@/lib/response';
import type { ParsedTestItem } from '@/lib/claudeParser';

function formatItem(item: ParsedTestItem): string {
    const check = item.passed === false ? '[ ]' : '[x]';
    const cleaned = item.raw.replace(/Lulus:\s*\[[^\]]*\]/i, `Lulus: ${check}`);
    return cleaned.includes('Lulus:') ? cleaned : `${cleaned}\n  - Lulus: ${check}`;
}

function formatTestBlock(
    packageTitle: string,
    beTests: ParsedTestItem[],
    feTests: ParsedTestItem[],
    untestedNotes: string,
): string {
    const lines: string[] = ['', `## Uji: ${packageTitle}`];
    if (beTests.length > 0) lines.push('### BE', ...beTests.map(formatItem));
    if (feTests.length > 0) lines.push('### FE', ...feTests.map(formatItem));
    if (untestedNotes) lines.push('', '### Belum bisa diuji', untestedNotes);
    return lines.join('\n') + '\n';
}

interface WriteLogsBody {
    packageTitle: string;
    beTests: ParsedTestItem[];
    feTests: ParsedTestItem[];
    untestedNotes: string;
}

export async function POST(req: Request) {
    try {
        const { packageTitle, beTests, feTests, untestedNotes } = (await req.json()) as WriteLogsBody;
        const config = await readBotConfig();
        const block = formatTestBlock(packageTitle, beTests, feTests, untestedNotes);

        const feDocPath = path.join(config.repoFe, 'PENGUJIANPANEL.md');
        const beDocPath = path.join(config.repoBe, 'PENGUJIAN.md');

        await Promise.all([fs.appendFile(feDocPath, block, 'utf-8'), fs.appendFile(beDocPath, block, 'utf-8')]);

        return ok({ message: `Berhasil dicatat ke:\n- ${feDocPath}\n- ${beDocPath}` });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal menulis file PENGUJIAN'));
    }
}

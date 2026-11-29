import type { ParsedClaudeResponse, ParsedTestItem } from './claudeParser';
import type { TestSide } from './types';

type StatusMap = Record<string, boolean>;

function summarizeSide(side: TestSide, tests: ParsedTestItem[], statuses: StatusMap): string | null {
    if (tests.length === 0) return null;
    const failed = tests.filter((t) => statuses[t.number] === false);
    return failed.length === 0
        ? `- ${side}: 1 sampai ${tests.length} lulus.`
        : `- ${side}: gagal di nomor ${failed.map((f) => f.number).join(', ')}.`;
}

export function buildReport(parsed: ParsedClaudeResponse, statuses: Record<TestSide, StatusMap>): string {
    return [
        `Hasil uji ${parsed.packageTitle}:`,
        summarizeSide('BE', parsed.beTests, statuses.BE),
        summarizeSide('FE', parsed.feTests, statuses.FE),
    ]
        .filter((line): line is string => line !== null)
        .join('\n');
}

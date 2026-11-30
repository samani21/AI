import type { ParsedClaudeResponse, ParsedTestItem } from './claudeParser';

type StatusMap = Record<string, boolean>;

function summarizeSide(side: string, tests: ParsedTestItem[], statuses: StatusMap): string | null {
    if (tests.length === 0) return null;
    const label = side.toUpperCase();
    const failed = tests.filter((t) => statuses[t.number] === false);
    return failed.length === 0
        ? `- ${label}: 1 sampai ${tests.length} lulus.`
        : `- ${label}: gagal di nomor ${failed.map((f) => f.number).join(', ')}.`;
}

export function buildReport(parsed: ParsedClaudeResponse, statuses: Record<string, StatusMap>): string {
    return [
        `Hasil uji ${parsed.packageTitle}:`,
        ...Object.entries(parsed.tests).map(([side, tests]) => summarizeSide(side, tests, statuses[side] ?? {})),
    ]
        .filter((line): line is string => line !== null)
        .join('\n');
}
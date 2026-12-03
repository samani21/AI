import type { ParsedClaudeResponse, ParsedTestItem } from './claudeParser';

type StatusMap = Record<string, boolean>;

function summarizeSide(side: string, tests: ParsedTestItem[], statuses: StatusMap): string | null {
    if (tests.length === 0) return null;
    const label = side.toUpperCase();
    const failed = tests.filter((t) => statuses[t.number] === false);
    const unchecked = tests.filter((t) => statuses[t.number] === undefined);

    if (failed.length === 0) {
        const head = `- ${label}: 1 sampai ${tests.length} lulus.`;
        return unchecked.length === 0
            ? head
            : `${head}\n  Belum dicek: nomor ${unchecked.map((t) => t.number).join(', ')}.`;
    }

    const lines = [`- ${label}: gagal di nomor ${failed.map((f) => f.number).join(', ')}.`];
    for (const t of failed) lines.push(`  - ${t.number}. ${t.title}: gagal`);
    if (unchecked.length > 0) lines.push(`  Belum dicek: nomor ${unchecked.map((t) => t.number).join(', ')}.`);
    return lines.join('\n');
}

export function buildReport(parsed: ParsedClaudeResponse, statuses: Record<string, StatusMap>): string {
    return [
        `Hasil uji ${parsed.packageTitle}:`,
        ...Object.entries(parsed.tests).map(([side, tests]) => summarizeSide(side, tests, statuses[side] ?? {})),
    ]
        .filter((line): line is string => line !== null)
        .join('\n');
}

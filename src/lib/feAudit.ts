import fs from 'fs/promises';
import path from 'path';
import type { AuditHit, AuditRuleResult } from './types';

interface AuditRule {
    id: string;
    label: string;
    regex: RegExp; // sengaja tanpa flag /g agar .test() tidak menyimpan state
    excludeFiles?: string[];
}

export const AUDIT_RULES: AuditRule[] = [
    {
        id: 'rule-1',
        label: 'Animasi/kelas terlarang (animate-in, fade-in, backdrop-blur, uppercase, tracking-wide, text-[10/11px])',
        regex: /animate-in|fade-in|slide-in-from|zoom-in|backdrop-blur|\buppercase\b|tracking-wide|text-\[10px\]|text-\[11px\]/,
    },
    {
        id: 'rule-2',
        label: 'Gradien/skala/pulse terlarang (animate-pulse, rounded-[2rem], bg-gradient, from-, to-, scale)',
        regex: /animate-pulse|rounded-\[2rem\]|bg-gradient|from-|to-|group-hover:opacity|hover:scale|active:scale/,
    },
    {
        id: 'rule-3',
        label: 'Palet warna di luar token (shadow/bg/text/border blue, cyan, purple, yellow, red, green, dll.)',
        regex: /shadow-(emerald|sky|amber|rose|blue|red|green|indigo|purple)|(bg|text|border)-(blue|cyan|fuchsia|purple|yellow|indigo|pink|orange|red|green)-/,
        excludeFiles: ['frames.ts'],
    },
    {
        id: 'rule-4',
        label: 'Tipe any eksplisit (: any, as any, <any>)',
        regex: /:\s*any\b|\bas\s+any\b|<any>/,
    },
];

async function collectTsFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
        entries.map(async (entry) => {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) return collectTsFiles(full);
            return entry.isFile() && /\.tsx?$/.test(entry.name) ? [full] : [];
        }),
    );
    return nested.flat();
}

/** Satu kali baca per file, semua aturan dicek dalam satu pass. */
export async function runFeAudit(repoFe: string): Promise<AuditRuleResult[]> {
    const files = await collectTsFiles(path.join(repoFe, 'src'));
    const hitsByRule = new Map<string, AuditHit[]>(AUDIT_RULES.map((r) => [r.id, []]));

    for (const filePath of files) {
        const baseName = path.basename(filePath);
        const relPath = path.relative(repoFe, filePath).replace(/\\/g, '/');
        const lines = (await fs.readFile(filePath, 'utf-8')).split(/\r?\n/);

        for (const rule of AUDIT_RULES) {
            if (rule.excludeFiles?.includes(baseName)) continue;
            const hits = hitsByRule.get(rule.id)!;
            lines.forEach((text, idx) => {
                if (rule.regex.test(text)) hits.push({ file: relPath, line: idx + 1, text: text.trim() });
            });
        }
    }

    return AUDIT_RULES.map((rule) => {
        const hits = hitsByRule.get(rule.id)!;
        return { id: rule.id, label: rule.label, passed: hits.length === 0, hits };
    });
}

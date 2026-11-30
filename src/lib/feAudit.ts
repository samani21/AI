import fs from 'fs/promises';
import path from 'path';
import { AUDIT_RULES } from './auditRules';
import type { AuditHit, AuditRuleResult } from './types';

const SKIP_DIRS = new Set(['node_modules', '.next', '.git', 'dist', 'build', 'coverage']);

async function collectTsFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
        entries.map(async (entry) => {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : collectTsFiles(full);
            return entry.isFile() && /\.tsx?$/.test(entry.name) ? [full] : [];
        }),
    );
    return nested.flat();
}

async function auditRoot(repoPath: string): Promise<string> {
    const src = path.join(repoPath, 'src');
    try {
        return (await fs.stat(src)).isDirectory() ? src : repoPath;
    } catch {
        return repoPath;
    }
}

/** Satu kali baca per file, semua aturan terpilih dicek dalam satu pass. */
export async function runFeAudit(repoPath: string, ruleIds: string[]): Promise<AuditRuleResult[]> {
    const rules = AUDIT_RULES.filter((r) => ruleIds.includes(r.id));
    const files = await collectTsFiles(await auditRoot(repoPath));
    const hitsByRule = new Map<string, AuditHit[]>(rules.map((r) => [r.id, []]));

    for (const filePath of files) {
        const baseName = path.basename(filePath);
        const relPath = path.relative(repoPath, filePath).replace(/\\/g, '/');
        const lines = (await fs.readFile(filePath, 'utf-8')).split(/\r?\n/);

        for (const rule of rules) {
            if (rule.excludeFiles?.includes(baseName)) continue;
            const hits = hitsByRule.get(rule.id)!;
            lines.forEach((text, idx) => {
                if (rule.regex.test(text)) hits.push({ file: relPath, line: idx + 1, text: text.trim() });
            });
        }
    }

    return rules.map((rule) => {
        const hits = hitsByRule.get(rule.id)!;
        return { id: rule.id, label: rule.label, passed: hits.length === 0, hits };
    });
}
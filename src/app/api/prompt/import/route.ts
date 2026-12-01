import { hasMarker, type PromptDocs } from '@/lib/promptDoc';
import { parseImport } from '@/lib/promptImport';
import { buildState, listTargets, readDocs, writeDoc } from '@/lib/promptStore';
import { errorMessage, fail, ok } from '@/lib/response';

const MAX_CHARS = 600_000;

function problem(label: string, text: string): string | null {
    if (text.length > MAX_CHARS) return `Prompt ${label} terlalu besar.`;
    if (!/^## 1\./m.test(text)) return `Prompt ${label} tidak punya bagian "## 1." (apakah salah tempel?).`;
    if (hasMarker(text)) return `Prompt ${label} memuat penanda PROMPPANEL; hapus dulu.`;
    return null;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { text?: unknown };
        const parsed = parseImport(typeof body.text === 'string' ? body.text : '');
        if (parsed.problem !== null || parsed.target === null) {
            return fail(parsed.problem ?? 'Target tidak terbaca.', 400);
        }
        const { target, text } = parsed;

        const issue = problem(target, text);
        if (issue) return fail(issue, 400);

        const existing = await readDocs();
        const replaced = existing?.[target] !== undefined;
        const backupFile = await writeDoc(target, text);

        const docs: PromptDocs = { ...(existing ?? {}), [target]: text };
        return ok({ state: buildState(docs, listTargets(docs)), backupFile, target, replaced });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal mengimpor prompt'));
    }
}

import { hasMarker, normalizeEol, type PromptDocs } from '@/lib/promptDoc';
import { buildState, readDocs, slotTargets, writeDocs } from '@/lib/promptStore';
import { isTargetName, toTarget } from '@/lib/promptTypes';
import { errorMessage, fail, ok } from '@/lib/response';

const MAX_CHARS = 600_000;

function problem(label: string, text: string): string | null {
    if (text.length > MAX_CHARS) return `Prompt ${label} terlalu besar.`;
    if (!/^## 1\./m.test(text)) return `Prompt ${label} tidak punya bagian "## 1." (apakah salah tempel?).`;
    if (hasMarker(text)) return `Prompt ${label} memuat penanda PROMPPANEL; hapus dulu.`;
    return null;
}

const asText = (v: unknown): string => (typeof v === 'string' ? normalizeEol(v).trim() : '');

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { docs?: unknown };
        const raw = isRecord(body.docs) ? body.docs : {};

        const incoming: [string, string][] = [];
        for (const [key, value] of Object.entries(raw)) {
            const target = toTarget(key);
            if (!isTargetName(target)) return fail(`Nama target "${key}" tidak valid.`, 400);
            const text = asText(value);
            if (text) incoming.push([target, text]);
        }
        if (incoming.length === 0) return fail('Isi minimal satu prompt.', 400);

        const issue = incoming.map(([label, text]) => problem(label, text)).find((p) => p !== null);
        if (issue) return fail(issue, 400);

        const existing = await readDocs();
        const docs: PromptDocs = { ...(existing ?? {}), ...Object.fromEntries(incoming) };

        const backupFile = await writeDocs(docs);
        return ok({ state: buildState(docs, await slotTargets(docs)), backupFile });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal mengimpor prompt'));
    }
}

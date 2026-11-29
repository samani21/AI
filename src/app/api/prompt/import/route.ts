import { hasMarker, normalizeEol, type PromptDocs } from '@/lib/promptDoc';
import { buildState, readDocs, writeDocs } from '@/lib/promptStore';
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
        const body = (await req.json()) as { fe?: unknown; be?: unknown };
        const fe = typeof body.fe === 'string' ? normalizeEol(body.fe).trim() : '';
        const be = typeof body.be === 'string' ? normalizeEol(body.be).trim() : '';

        const existing = await readDocs();
        const docs: PromptDocs = {
            FE: fe || existing?.FE || '',
            BE: be || existing?.BE || '',
        };
        if (!docs.FE || !docs.BE) return fail('Prompt FE dan BE keduanya wajib diisi untuk impor pertama.', 400);

        const issue = (fe && problem('FE', fe)) || (be && problem('BE', be));
        if (issue) return fail(issue, 400);

        const backupFile = await writeDocs(docs);
        return ok({ state: buildState(docs), backupFile });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal mengimpor prompt'));
    }
}
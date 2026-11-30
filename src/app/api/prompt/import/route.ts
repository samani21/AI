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

const asText = (v: unknown): string => (typeof v === 'string' ? normalizeEol(v).trim() : '');

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as { fe?: unknown; be?: unknown; canvas?: unknown };
        const fe = asText(body.fe);
        const be = asText(body.be);
        const canvas = asText(body.canvas);
        if (!fe && !be && !canvas) return fail('Isi minimal satu prompt (FE, BE, atau CANVAS).', 400);

        const existing = await readDocs();
        const docs: PromptDocs = {
            FE: fe || existing?.FE || '',
            BE: be || existing?.BE || '',
            CANVAS: canvas || existing?.CANVAS || '',
        };
        if (!docs.FE || !docs.BE) return fail('Prompt FE dan BE keduanya wajib diisi untuk impor pertama.', 400);

        const incoming: [string, string][] = [
            ['FE', fe],
            ['BE', be],
            ['CANVAS', canvas],
        ];
        const issue = incoming.map(([label, text]) => (text ? problem(label, text) : null)).find((p) => p !== null);
        if (issue) return fail(issue, 400);

        const backupFile = await writeDocs(docs);
        return ok({ state: buildState(docs), backupFile });
    } catch (err) {
        return fail(errorMessage(err, 'Gagal mengimpor prompt'));
    }
}
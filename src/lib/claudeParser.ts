export type RepoTarget = 'BE' | 'FE' | 'POSTMAN';
type TestSide = 'BE' | 'FE';

export interface ParsedFile {
    id: string;
    target: RepoTarget;
    path: string;
    content: string;
}

/** File yang dikenali tetapi bukan isi lengkap (instruksi sisip), jadi tidak ikut Terapkan. */
export interface SkippedFile {
    target: RepoTarget;
    path: string;
    reason: string;
}

export interface ParsedTestItem {
    number: string;
    title: string;
    raw: string;
    passed: boolean | null;
}

export interface ParsedClaudeResponse {
    packageTitle: string;
    files: ParsedFile[];
    skipped: SkippedFile[];
    beTests: ParsedTestItem[];
    feTests: ParsedTestItem[];
    untestedNotes: string;
    seedCommand: string | null;
    cleanSeedCommand: string | null;
}

// ---------- Konstanta & regex ----------
const FE_PREFIXES = ['src/app/', 'src/components/', 'src/features/', 'src/lib/', 'src/types/', 'src/utils/', 'public/'];
const FE_EXACT_FILES = ['src/middleware.ts'];
const BE_PREFIXES = ['src/config/', 'src/routes/', 'src/schemas/', 'src/services/', 'src/sockets/', 'src/utils/', 'scripts/', 'prisma/'];
const BE_EXACT_FILES = ['src/server.ts'];

const DEFAULT_TITLE = 'Batch Uji Terbaru';
const TAGGED_WINDOW = 8;
const PLAIN_WINDOW = 3;
const PARTIAL_REASON = 'Bukan isi lengkap (hanya instruksi sisip). Edit manual di repo.';

/** Dipakai juga di server untuk memvalidasi perintah seed sebelum dieksekusi. */
export const SEED_COMMAND_REGEX = /^npx tsx scripts\/[\w.-]+\.ts(?: --hapus)?$/;

const FILE_PATH = String.raw`[a-zA-Z0-9_./\[\]-]+\.(?:ts|tsx|js|jsx|json|prisma|sql)`;
// Grup: 1 = tag dalam kurung siku, 2 = tag polos, 3 = path
// Contoh: "[BE] src/a.ts", "**[FE] src/a.ts**", "### BE src/a.ts", "5. src/a.ts", "Postman: postman/x.json"
const HEADER_REGEX = new RegExp(
    String.raw`^(?:#{1,6}\s*)?(?:\*{2})?(?:(?:\[(BE|FE|POSTMAN)\]|(BE|FE|POSTMAN)(?=[\s:]))\s*[:\-]?\s*|(?:\d+\.\s*)?(?:Postman:\s*)?)` +
    '`?' +
    `(${FILE_PATH})` +
    '`?' +
    String.raw`(?:\*{2})?(?:\s*\([^)]*\))?\s*:?\s*$`,
);
const SECTION_STOP_REGEX =
    /^(?:##\s+|(?:\d+\.\s+)?(?:Kode|Perintah|Postman|Catatan uji|Hal yang perlu|Bagian prompt|Daftar periksa|Ringkasan|Cara uji)\b|Uji:|Belum bisa diuji|Bagian prompt yang akan diupdate|Bawa ke chat Canvas)/i;
const LANG_MARKER_REGEX = /^(?:typescript|tsx|ts|javascript|jsx|js|json|prisma|sql|powershell|bash)$/i;
const PARTIAL_REGEX =
    /tambahkan|perubahannya|hanya\s+(?:dua|satu|tiga|empat)\s+baris|tidak\s+berubah|sisa\s+isi|di\s+bawah\s+(?:import|fastify)|ganti\s+(?:baris|bagian|butir)/i;

const FE_SIDE_REGEX = /^(?:##\s*)?Uji:.*sisi\s+FE|^###\s*FE\b/i;
const BE_SIDE_REGEX = /^(?:##\s*)?Uji:.*sisi\s+BE|^###\s*BE\b/i;
const LANGKAH_REGEX = /^(?:-\s*)?Langkah:\s*(.+)$/i;
const HASIL_REGEX = /^(?:-\s*)?Hasil\s+benar:\s*(.+)$/i;
const LULUS_REGEX = /^(?:-\s*)?Lulus:\s*\[([^\]]*)\]/i;

interface Header {
    target: RepoTarget;
    path: string;
    tagged: boolean;
}

interface CodeBlock {
    code: string[];
    prose: string[];
    nextIndex: number;
}

// ---------- Deteksi target ----------
function detectTarget(rawTag: string | undefined, filePath: string): RepoTarget | null {
    if (rawTag === 'POSTMAN' || filePath.startsWith('postman/') || filePath.endsWith('.postman_collection.json')) {
        return 'POSTMAN';
    }
    if (rawTag === 'FE' || FE_EXACT_FILES.includes(filePath) || FE_PREFIXES.some((p) => filePath.startsWith(p))) {
        return 'FE';
    }
    if (rawTag === 'BE' || BE_EXACT_FILES.includes(filePath) || BE_PREFIXES.some((p) => filePath.startsWith(p))) {
        return 'BE';
    }
    return null;
}

function matchHeader(line: string): Header | null {
    const m = line.match(HEADER_REGEX);
    if (!m) return null;
    const tag = m[1] ?? m[2];
    const filePath = (m[3] ?? '').trim().replace(/\\/g, '/');
    const target = detectTarget(tag, filePath);
    return target && filePath ? { target, path: filePath, tagged: Boolean(tag) } : null;
}

const isStopLine = (line: string): boolean => HEADER_REGEX.test(line) || SECTION_STOP_REGEX.test(line);

// ---------- Ekstraksi file ----------
/** Baca isi kode setelah header: pagar ``` atau penanda bahasa polos. Kalimat pengantar ikut dicatat. */
function readCodeBlock(lines: string[], headerIdx: number, window: number): CodeBlock | null {
    const prose: string[] = [];
    let cursor = headerIdx + 1;

    for (; cursor < lines.length && cursor - headerIdx <= window; cursor++) {
        const t = lines[cursor].trim();
        if (t.startsWith('```') || LANG_MARKER_REGEX.test(t)) break;
        if (HEADER_REGEX.test(t)) return null;
        if (t) prose.push(t);
    }
    if (cursor >= lines.length || cursor - headerIdx > window) return null;

    const marker = lines[cursor].trim();
    const code: string[] = [];

    if (marker.startsWith('```')) {
        cursor++;
        while (cursor < lines.length && !lines[cursor].trim().startsWith('```')) code.push(lines[cursor++]);
        return { code, prose, nextIndex: cursor + 1 };
    }

    cursor++;
    while (cursor < lines.length && !isStopLine(lines[cursor].trim())) code.push(lines[cursor++]);
    return { code, prose, nextIndex: cursor };
}

function extractFiles(lines: string[]): { files: ParsedFile[]; skipped: SkippedFile[] } {
    const files: ParsedFile[] = [];
    const skipped: SkippedFile[] = [];
    let i = 0;

    while (i < lines.length) {
        const header = matchHeader(lines[i].trim());
        const block = header ? readCodeBlock(lines, i, header.tagged ? TAGGED_WINDOW : PLAIN_WINDOW) : null;
        if (!header || !block) {
            i++;
            continue;
        }

        i = block.nextIndex;
        const content = block.code.join('\n').trim();
        const duplicate =
            files.some((f) => f.path === header.path && f.target === header.target) ||
            skipped.some((f) => f.path === header.path && f.target === header.target);
        if (!content || duplicate) continue;

        if (PARTIAL_REGEX.test(block.prose.join(' '))) {
            skipped.push({ target: header.target, path: header.path, reason: PARTIAL_REASON });
            continue;
        }

        files.push({
            id: `${header.target}-${files.length}-${header.path}`,
            target: header.target,
            path: header.path,
            content: content + '\n',
        });
    }
    return { files, skipped };
}

// ---------- Ekstraksi uji ----------
function findTitle(lines: string[], langkahIdx: number): string {
    let idx = langkahIdx - 1;
    while (idx >= 0 && !lines[idx].trim()) idx--;
    const raw = idx >= 0 ? lines[idx].trim() : 'Item Uji';
    return raw.replace(/^(?:\d+\.\s*|-\s*)/, '').trim();
}

/** Kumpulkan baris Langkah/Hasil benar sampai ketemu "Lulus:". */
function readTestBody(lines: string[], langkahIdx: number, firstStep: string) {
    const langkah = [firstStep];
    const hasil: string[] = [];
    let mode: 'LANGKAH' | 'HASIL' = 'LANGKAH';
    let passed: boolean | null = null;
    let endIdx = langkahIdx + 1;

    while (endIdx < lines.length) {
        const sub = lines[endIdx].trim();
        if (sub) {
            const hasilMatch = sub.match(HASIL_REGEX);
            const lulusMatch = sub.match(LULUS_REGEX);
            if (hasilMatch) {
                mode = 'HASIL';
                hasil.push(hasilMatch[1].trim());
            } else if (lulusMatch) {
                passed = lulusMatch[1].trim().toLowerCase() === 'x' ? true : null;
                break;
            } else {
                (mode === 'LANGKAH' ? langkah : hasil).push(sub);
            }
        }
        endIdx++;
    }
    return { langkah, hasil, passed, endIdx };
}

function extractTests(lines: string[]): { beTests: ParsedTestItem[]; feTests: ParsedTestItem[] } {
    const tests: Record<TestSide, ParsedTestItem[]> = { BE: [], FE: [] };
    let side: TestSide = 'BE';

    for (let idx = 0; idx < lines.length; idx++) {
        const trimmed = lines[idx].trim();

        if (FE_SIDE_REGEX.test(trimmed)) {
            side = 'FE';
            continue;
        }
        if (BE_SIDE_REGEX.test(trimmed)) {
            side = 'BE';
            continue;
        }

        const langkahMatch = trimmed.match(LANGKAH_REGEX);
        if (!langkahMatch || idx === 0) continue;

        const title = findTitle(lines, idx);
        const body = readTestBody(lines, idx, langkahMatch[1].trim());
        const number = String(tests[side].length + 1);

        tests[side].push({
            number,
            title,
            passed: body.passed,
            raw: [
                `${number}. ${title}`,
                `  - Langkah: ${body.langkah.join(' ')}`,
                `  - Hasil benar: ${body.hasil.join(' ')}`,
                `  - Lulus: [${body.passed ? 'x' : ' '}]`,
            ].join('\n'),
        });

        idx = body.endIdx;
    }

    return { beTests: tests.BE, feTests: tests.FE };
}

// ---------- Metadata ----------
function extractMeta(rawText: string) {
    const seed = rawText.match(/npx\s+tsx\s+scripts\/[a-zA-Z0-9_.-]+\.ts(?!\s+--hapus)/);
    const cleanSeed = rawText.match(/npx\s+tsx\s+scripts\/[a-zA-Z0-9_.-]+\.ts\s+--hapus/);
    const title = rawText.match(/(?:##\s*)?Uji:\s*([^\r\n(]+)/i);
    const untested = rawText.match(/Belum bisa diuji:\s*([^\r\n]+)/i);

    return {
        seedCommand: seed ? seed[0] : null,
        cleanSeedCommand: cleanSeed ? cleanSeed[0] : null,
        packageTitle: title ? title[1].trim().replace(/,\s*sisi\s+(BE|FE)$/i, '') : DEFAULT_TITLE,
        untestedNotes: untested ? untested[1].trim() : '',
    };
}

export function parseClaudeOutput(rawText: string): ParsedClaudeResponse {
    const lines = rawText.split(/\r?\n/);
    return {
        ...extractFiles(lines),
        ...extractTests(lines),
        ...extractMeta(rawText),
    };
}
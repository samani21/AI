import type { RepoConfig } from './types';

/** Id repo (huruf kecil) atau 'POSTMAN'. */
export type RepoTarget = string;
export const POSTMAN_TARGET = 'POSTMAN';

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
  /** Kunci = id repo. */
  tests: Record<string, ParsedTestItem[]>;
  untestedNotes: string;
  seedCommand: string | null;
  cleanSeedCommand: string | null;
}

// ---------- Konstanta & regex ----------
const DEFAULT_TITLE = 'Batch Uji Terbaru';
const TAGGED_WINDOW = 8;
const PLAIN_WINDOW = 3;
const PARTIAL_REASON = 'Bukan isi lengkap (hanya instruksi sisip). Edit manual di repo.';

/** Dipakai juga di server untuk memvalidasi perintah seed sebelum dieksekusi. */
export const SEED_COMMAND_REGEX = /^npx tsx scripts\/[\w.-]+\.ts(?: --hapus)?$/;

const FILE_PATH = String.raw`[a-zA-Z0-9_./\[\]-]+\.(?:ts|tsx|js|jsx|json|prisma|sql|php|vue|css|scss|yml|yaml|xml)`;
// Judul penutup dicocokkan dengan huruf kapital di awal dan tidak boleh diikuti simbol kode,
// supaya baris kode seperti "postman: boolean;" tidak dikira judul bagian.
// Catatan: kata judul uji ditulis Uj[i] supaya teks berkas ini sendiri tidak dibaca sebagai judul bila ikut tertempel.
const SECTION_STOP_REGEX =
  /^(?:##\s+|(?:\d+\.\s+)?(?:Kode|Perintah|Postman|Catatan uji|Hal yang perlu|Bagian prompt|Daftar periksa|Ringkasan|Cara uji)(?![\w;,=(){}[\].-])|Uj[i]:|Belum bisa diuji|Bagian prompt yang akan diupdate|Bawa ke chat Canvas)/;
const LANG_MARKER_REGEX = /^(?:typescript|tsx|ts|javascript|jsx|js|json|prisma|sql|powershell|bash|php|html|vue|css|scss|yaml|yml|xml|blade)$/i;
const PARTIAL_REGEX =
  /tambahkan|perubahannya|hanya\s+(?:dua|satu|tiga|empat)\s+baris|tidak\s+berubah|sisa\s+isi|di\s+bawah\s+(?:import|fastify)|ganti\s+(?:baris|bagian|butir)/i;

const LANGKAH_REGEX = /^(?:-\s*)?Langkah:\s*(.+)$/i;
const HASIL_REGEX = /^(?:-\s*)?Hasil\s+benar:\s*(.+)$/i;
const LULUS_REGEX = /^(?:-\s*)?Lulus:\s*\[([^\]]*)\]/i;

// Metadata paket: hanya dibaca dari awal baris, dan isi blok berpagar dilewati lebih dulu.
const FENCE_OPEN_REGEX = /^\s*(`{3,}|~{3,})/;
const FENCE_CLOSE_REGEX = /^\s*(`{3,}|~{3,})\s*$/;
const TITLE_HEADING_REGEX = /^\s*#{1,6}\s*Uji\s*:\s*([^\r\n(]+)/i;
const TITLE_PLAIN_REGEX = /^\s*Uji\s*:\s*([^\r\n(]+)/i;
const UNTESTED_REGEX = /^\s*(?:[-*]\s+)?(?:#{1,6}\s*)?Belum\s+bisa\s+diuji\s*:\s*([^\r\n]+)/i;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface ParseContext {
  repos: RepoConfig[];
  headerRegex: RegExp;
  sideMatchers: { id: string; regex: RegExp }[];
  defaultSide: string;
}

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

function buildContext(repos: RepoConfig[]): ParseContext {
  const tags = [...repos.map((r) => escapeRegex(r.id)), 'POSTMAN'].join('|');
  // Grup: 1 = tag dalam kurung siku, 2 = tag polos, 3 = path
  // Contoh: "[api] src/a.ts", "**[web] src/a.ts**", "### api src/a.ts", "5. src/a.ts", "Postman: postman/x.json"
  const headerRegex = new RegExp(
    String.raw`^(?:#{1,6}\s*)?(?:\*{2})?(?:(?:\[(${tags})\]|(${tags})(?=[\s:]))\s*[:\-]?\s*|(?:\d+\.\s*)?(?:Postman:\s*)?)` +
    '`?' +
    `(${FILE_PATH})` +
    '`?' +
    String.raw`(?:\*{2})?(?:\s*\([^)]*\))?\s*:?\s*$`,
    'i',
  );
  const sideMatchers = repos.map((r) => {
    const id = escapeRegex(r.id);
    return {
      id: r.id,
      regex: new RegExp(String.raw`^(?:##\s*)?Uj[i]:.*sisi\s+${id}(?![\w-])|^###\s*${id}(?![\w-])`, 'i'),
    };
  });
  const defaultSide = (repos.find((r) => r.role === 'backend') ?? repos[0])?.id ?? '';
  return { repos, headerRegex, sideMatchers, defaultSide };
}

// ---------- Deteksi target ----------
function matchesPrefix(repo: RepoConfig, filePath: string): boolean {
  return repo.prefixes
    .map((p) => p.trim())
    .filter(Boolean)
    .some((p) => (p.endsWith('/') ? filePath.startsWith(p) : filePath === p));
}

function detectTarget(ctx: ParseContext, rawTag: string | undefined, filePath: string): RepoTarget | null {
  if (rawTag) {
    const tag = rawTag.toLowerCase();
    if (tag === 'postman') return POSTMAN_TARGET;
    const tagged = ctx.repos.find((r) => r.id === tag);
    if (tagged) return tagged.id;
  }
  if (filePath.startsWith('postman/') || filePath.endsWith('.postman_collection.json')) return POSTMAN_TARGET;
  return ctx.repos.find((r) => matchesPrefix(r, filePath))?.id ?? null;
}

function matchHeader(ctx: ParseContext, line: string): Header | null {
  const m = line.match(ctx.headerRegex);
  if (!m) return null;
  const tag = m[1] ?? m[2];
  const filePath = (m[3] ?? '').trim().replace(/\\/g, '/');
  const target = detectTarget(ctx, tag, filePath);
  return target && filePath ? { target, path: filePath, tagged: Boolean(tag) } : null;
}

/** Penutup blok tanpa pagar: header file berikutnya, judul bagian, atau label bahasa yang berdiri sendiri. */
const isStopLine = (ctx: ParseContext, line: string): boolean =>
  ctx.headerRegex.test(line) || SECTION_STOP_REGEX.test(line) || LANG_MARKER_REGEX.test(line);

// ---------- Ekstraksi file ----------
/** Baca isi kode setelah header: pagar ``` atau penanda bahasa polos. Kalimat pengantar ikut dicatat. */
function readCodeBlock(ctx: ParseContext, lines: string[], headerIdx: number, window: number): CodeBlock | null {
  const prose: string[] = [];
  let cursor = headerIdx + 1;

  for (; cursor < lines.length && cursor - headerIdx <= window; cursor++) {
    const t = lines[cursor].trim();
    if (t.startsWith('```') || LANG_MARKER_REGEX.test(t)) break;
    if (ctx.headerRegex.test(t)) return null;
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
  while (cursor < lines.length && !isStopLine(ctx, lines[cursor].trim())) code.push(lines[cursor++]);
  return { code, prose, nextIndex: cursor };
}

function extractFiles(ctx: ParseContext, lines: string[]): { files: ParsedFile[]; skipped: SkippedFile[] } {
  const files: ParsedFile[] = [];
  const skipped: SkippedFile[] = [];
  let i = 0;

  while (i < lines.length) {
    const header = matchHeader(ctx, lines[i].trim());
    const block = header ? readCodeBlock(ctx, lines, i, header.tagged ? TAGGED_WINDOW : PLAIN_WINDOW) : null;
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

function extractTests(ctx: ParseContext, lines: string[]): Record<string, ParsedTestItem[]> {
  const tests: Record<string, ParsedTestItem[]> = Object.fromEntries(ctx.repos.map((r) => [r.id, []]));
  if (ctx.repos.length === 0) return tests;
  let side = ctx.defaultSide;

  for (let idx = 0; idx < lines.length; idx++) {
    const trimmed = lines[idx].trim();

    const switched = ctx.sideMatchers.find((m) => m.regex.test(trimmed));
    if (switched) {
      side = switched.id;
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

  return tests;
}

// ---------- Metadata ----------
/** Pisahkan baris di luar dan di dalam blok berpagar (pagar bersarang dihitung dari panjang dan jenisnya). */
function splitFenced(lines: string[]): { outside: string[]; inside: string[] } {
  const outside: string[] = [];
  const inside: string[] = [];
  let fence: string | null = null;

  for (const line of lines) {
    if (fence === null) {
      const open = line.match(FENCE_OPEN_REGEX);
      if (open) {
        fence = open[1];
      } else {
        outside.push(line);
      }
      continue;
    }
    const close = line.match(FENCE_CLOSE_REGEX);
    if (close && close[1][0] === fence[0] && close[1].length >= fence.length) {
      fence = null;
    } else {
      inside.push(line);
    }
  }
  return { outside, inside };
}

/** Kecocokan pertama: baris di luar pagar dulu, baru di dalam pagar; regex berurutan menurut prioritas. */
function firstMatch(groups: string[][], regexes: RegExp[]): string | null {
  for (const group of groups) {
    for (const regex of regexes) {
      for (const line of group) {
        const m = line.match(regex);
        if (m) return m[1];
      }
    }
  }
  return null;
}

function extractMeta(rawText: string, lines: string[]) {
  const seed = rawText.match(/npx\s+tsx\s+scripts\/[a-zA-Z0-9_.-]+\.ts(?!\s+--hapus)/);
  const cleanSeed = rawText.match(/npx\s+tsx\s+scripts\/[a-zA-Z0-9_.-]+\.ts\s+--hapus/);

  const { outside, inside } = splitFenced(lines);
  const groups = [outside, inside];
  const title = firstMatch(groups, [TITLE_HEADING_REGEX, TITLE_PLAIN_REGEX]);
  const untested = firstMatch(groups, [UNTESTED_REGEX]);

  return {
    seedCommand: seed ? seed[0] : null,
    cleanSeedCommand: cleanSeed ? cleanSeed[0] : null,
    packageTitle: title ? title.trim().replace(/,\s*sisi\s+[\w-]+$/i, '') : DEFAULT_TITLE,
    untestedNotes: untested ? untested.trim() : '',
  };
}

export function parseClaudeOutput(rawText: string, repos: RepoConfig[]): ParsedClaudeResponse {
  const lines = rawText.split(/\r?\n/);
  const ctx = buildContext(repos);
  return {
    ...extractFiles(ctx, lines),
    tests: extractTests(ctx, lines),
    ...extractMeta(rawText, lines),
  };
}

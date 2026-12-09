// Khusus server: catatan uji tiap repo disimpan di uji-catatan.json di akar repo itu.
import fs from 'fs/promises';
import { HttpError } from './response';
import { resolveInside } from './safePath';
import type { ParsedTestItem } from './claudeParser';
import type { RepoNotes } from './testNotesStorage';

const NOTES_FILE = 'uji-catatan.json';
const MAX_TESTS = 200;
const MAX_PACKAGE_TITLE = 200;
const MAX_UNTESTED = 1000;
const MAX_TEST_TITLE = 300;
const MAX_TEST_RAW = 5000;
const MAX_NUMBER = 6;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isNotFound = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && e.code === 'ENOENT';

const fileFor = (repoDir: string): string => resolveInside(repoDir, NOTES_FILE);

function toTest(value: unknown): ParsedTestItem | null {
  if (!isRecord(value)) return null;
  const { number, title, raw, passed } = value;
  if (typeof number !== 'string' || !number.trim() || number.length > MAX_NUMBER) return null;
  if (typeof title !== 'string' || typeof raw !== 'string') return null;
  return {
    number,
    title: title.slice(0, MAX_TEST_TITLE),
    raw: raw.slice(0, MAX_TEST_RAW),
    passed: typeof passed === 'boolean' ? passed : null,
  };
}

/** Rapikan isi dari berkas atau dari client; null bila tidak ada satu pun uji yang sah. */
export function sanitizeNotes(raw: unknown): RepoNotes | null {
  if (!isRecord(raw) || !Array.isArray(raw.tests)) return null;

  const tests: ParsedTestItem[] = [];
  const numbers = new Set<string>();
  for (const entry of raw.tests.slice(0, MAX_TESTS)) {
    const item = toTest(entry);
    if (!item || numbers.has(item.number)) continue;
    numbers.add(item.number);
    tests.push(item);
  }
  if (tests.length === 0) return null;

  const statuses: Record<string, boolean> = {};
  if (isRecord(raw.statuses)) {
    for (const t of tests) {
      const mark = raw.statuses[t.number];
      if (typeof mark === 'boolean') statuses[t.number] = mark;
    }
  }

  const notes: RepoNotes = {
    packageTitle: typeof raw.packageTitle === 'string' ? raw.packageTitle.slice(0, MAX_PACKAGE_TITLE) : '',
    untestedNotes: typeof raw.untestedNotes === 'string' ? raw.untestedNotes.slice(0, MAX_UNTESTED) : '',
    tests,
    statuses,
  };
  if (typeof raw.savedAt === 'string') notes.savedAt = raw.savedAt;
  return notes;
}

/** Baca uji-catatan.json repo; null bila berkas belum ada atau kosong. */
export async function readRepoNotes(repoDir: string): Promise<RepoNotes | null> {
  let text: string;
  try {
    text = await fs.readFile(fileFor(repoDir), 'utf-8');
  } catch (e: unknown) {
    if (isNotFound(e)) return null;
    throw e;
  }
  if (!text.trim()) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HttpError(
      500,
      'Berkas uji-catatan.json di repo rusak (mungkin sisa konflik git). Perbaiki atau hapus berkas itu.',
    );
  }
  return sanitizeNotes(raw);
}

/** Urutan dan indentasi tetap, diakhiri baris baru, supaya diff git kecil. */
export async function writeRepoNotes(repoDir: string, notes: RepoNotes): Promise<void> {
  await fs.writeFile(fileFor(repoDir), `${JSON.stringify(notes, null, 2)}\n`, 'utf-8');
}

export async function deleteRepoNotes(repoDir: string): Promise<void> {
  await fs.rm(fileFor(repoDir), { force: true });
}

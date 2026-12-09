import { postJson } from './client';
import type { ParsedTestItem } from './claudeParser';
import type { RepoConfig } from './types';

/** Catatan uji dari jawaban Claude terakhir (tanpa status). */
export interface SavedNotes {
  packageTitle: string;
  untestedNotes: string;
  /** Kunci = id repo. */
  tests: Record<string, ParsedTestItem[]>;
}

/** Status per repo, lalu per nomor uji: true = lulus, false = gagal. */
export type SavedStatuses = Record<string, Record<string, boolean>>;

/** Isi satu berkas `uji-catatan.json` di akar sebuah repo. */
export interface RepoNotes {
  packageTitle: string;
  untestedNotes: string;
  tests: ParsedTestItem[];
  /** Kunci = nomor uji. */
  statuses: Record<string, boolean>;
  /** Diisi server saat menyimpan. */
  savedAt?: string;
}

export interface NotesResponse {
  success: boolean;
  message?: string;
  notes?: RepoNotes | null;
}

export interface LoadedNotes {
  saved: SavedNotes | null;
  statuses: SavedStatuses;
  /** Pesan bila ada repo yang catatannya gagal dibaca; kosong bila semua lancar. */
  warning: string;
}

export interface SyncResult {
  ok: boolean;
  message: string;
}

const ENDPOINT = '/api/uji-catatan';

async function call(body: Record<string, unknown>): Promise<NotesResponse> {
  return postJson<NotesResponse>(ENDPOINT, body);
}

/** Baca catatan semua repo project ini lalu gabungkan jadi satu tampilan. */
export async function loadNotes(tabId: string, repos: Pick<RepoConfig, 'id' | 'path'>[]): Promise<LoadedNotes> {
  const found: { repoId: string; notes: RepoNotes }[] = [];
  const problems: string[] = [];

  await Promise.all(
    repos
      .filter((r) => r.path.trim())
      .map(async (repo) => {
        try {
          const res = await call({ action: 'read', tabId, repoId: repo.id });
          if (!res.success) {
            problems.push(`${repo.id}: ${res.message ?? 'gagal dibaca'}`);
            return;
          }
          if (res.notes) found.push({ repoId: repo.id, notes: res.notes });
        } catch {
          problems.push(`${repo.id}: gagal menghubungi server`);
        }
      }),
  );

  if (found.length === 0) return { saved: null, statuses: {}, warning: problems.join('; ') };

  // Judul paket dan catatan belum bisa diuji diambil dari berkas yang paling baru disimpan.
  found.sort((a, b) => (b.notes.savedAt ?? '').localeCompare(a.notes.savedAt ?? ''));
  const newest = found[0].notes;
  const tests: Record<string, ParsedTestItem[]> = {};
  const statuses: SavedStatuses = {};
  for (const repo of repos) {
    const hit = found.find((f) => f.repoId === repo.id);
    tests[repo.id] = hit?.notes.tests ?? [];
    if (hit) statuses[repo.id] = hit.notes.statuses;
  }
  return {
    saved: { packageTitle: newest.packageTitle, untestedNotes: newest.untestedNotes, tests },
    statuses,
    warning: problems.join('; '),
  };
}

/** Bagian catatan yang jatuh ke satu repo; null bila repo itu tidak punya uji. */
export function repoPayload(
  saved: SavedNotes | null,
  statuses: Record<string, boolean> | undefined,
  repoId: string,
): RepoNotes | null {
  const tests = saved?.tests[repoId] ?? [];
  if (!saved || tests.length === 0) return null;
  const marks: Record<string, boolean> = {};
  for (const t of tests) {
    const mark = statuses?.[t.number];
    if (typeof mark === 'boolean') marks[t.number] = mark;
  }
  return { packageTitle: saved.packageTitle, untestedNotes: saved.untestedNotes, tests, statuses: marks };
}

export async function saveRepoNotes(tabId: string, repoId: string, notes: RepoNotes): Promise<SyncResult> {
  try {
    const res = await call({ action: 'save', tabId, repoId, notes });
    return { ok: res.success, message: res.message ?? '' };
  } catch {
    return { ok: false, message: 'Gagal menghubungi server.' };
  }
}

export async function clearRepoNotes(tabId: string, repoId: string): Promise<SyncResult> {
  try {
    const res = await call({ action: 'clear', tabId, repoId });
    return { ok: res.success, message: res.message ?? '' };
  } catch {
    return { ok: false, message: 'Gagal menghubungi server.' };
  }
}

export function countTests(tests: Record<string, ParsedTestItem[]>): number {
  return Object.values(tests).reduce((sum, list) => sum + list.length, 0);
}

/** Sidik jari isi uji (tanpa status), untuk mengenali apakah jawaban yang ditempel sudah berbeda dari catatan. */
export function testSignature(tests: Record<string, ParsedTestItem[]>): string {
  const sides = Object.keys(tests)
    .filter((side) => tests[side].length > 0)
    .sort()
    .map((side) => [side, tests[side].map((t) => [t.number, t.title, t.raw])]);
  return JSON.stringify(sides);
}

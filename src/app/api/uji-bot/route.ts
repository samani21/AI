import fs from 'fs/promises';
import { readProjects } from '@/lib/config';
import { errorMessage, fail, HttpError, ok } from '@/lib/response';
import { resolveInside } from '@/lib/safePath';
import type { RepoConfig } from '@/lib/types';
import { isUjiRef, MAX_UJI_FILE_BYTES, parseUjiFile, ujiFile, ujiId, type UjiDefinition } from '@/lib/ujiBot';

type UjiAction = 'start' | 'read' | 'report' | 'status';

interface UjiRequest {
    action?: UjiAction;
    tabId?: string;
    repoId?: string;
    paket?: string;
    nomor?: string;
    passed?: boolean;
    log?: string;
}

interface StoredResult {
    passed: boolean;
    log: string;
    at: number;
}

/** Hasil uji disimpan di memori server (bertahan antar request dan hot reload, hilang saat server restart). */
type UjiGlobal = typeof globalThis & { __botUjiResults?: Map<string, StoredResult> };

const MAX_RESULTS = 50;
const MAX_LOG_CHARS = 20000;

function resultStore(): Map<string, StoredResult> {
    const g = globalThis as UjiGlobal;
    if (!g.__botUjiResults) g.__botUjiResults = new Map();
    return g.__botUjiResults;
}

/** Cari berkas bot di repo yang diminta (atau repo pertama yang punya berkasnya) lalu validasi isinya. */
async function findDefinition(
    repos: RepoConfig[],
    paket: string,
    nomor: string,
    repoId: string | undefined,
): Promise<{ repoId: string; definition: UjiDefinition }> {
    const pool = repoId ? repos.filter((r) => r.id === repoId) : repos;
    if (repoId && pool.length === 0) throw new HttpError(404, `Repo "${repoId}" tidak ada di project ini.`);

    const rel = ujiFile({ paket, nomor });
    for (const repo of pool) {
        if (!repo.path) continue;
        const full = resolveInside(repo.path, rel);
        let size = 0;
        try {
            const stat = await fs.stat(full);
            if (!stat.isFile()) continue;
            size = stat.size;
        } catch {
            continue;
        }
        if (size > MAX_UJI_FILE_BYTES) {
            throw new HttpError(400, `${rel} terlalu besar (maksimal ${MAX_UJI_FILE_BYTES / 1000} KB).`);
        }
        const parsed = parseUjiFile(await fs.readFile(full, 'utf-8'));
        if (!parsed.definition) {
            throw new HttpError(400, `${rel} tidak valid:\n${parsed.errors.map((e) => `- ${e}`).join('\n')}`);
        }
        return { repoId: repo.id, definition: parsed.definition };
    }
    throw new HttpError(404, `Berkas ${rel} tidak ditemukan di repo ${pool.map((r) => r.name).join(', ') || '(tidak ada repo)'}.`);
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as UjiRequest;
        const paket = typeof body.paket === 'string' ? body.paket : '';
        const nomor = typeof body.nomor === 'string' ? body.nomor : '';
        if (!isUjiRef(paket, nomor)) throw new HttpError(400, 'Paket atau nomor uji tidak valid.');

        const { config, activeTabId } = await readProjects();
        if (body.tabId !== undefined && body.tabId !== activeTabId) {
            throw new HttpError(409, 'Tab aktif sudah berpindah. Muat ulang halaman lalu coba lagi.');
        }

        const repoId = typeof body.repoId === 'string' && body.repoId.length <= 40 ? body.repoId : undefined;
        const store = resultStore();
        const keyFor = (id: string) => `${activeTabId}|${id}|${ujiId({ paket, nomor })}`;

        switch (body.action) {
            case 'read': {
                const found = await findDefinition(config.repos, paket, nomor, repoId);
                return ok({ repoId: found.repoId, definition: found.definition });
            }
            case 'start': {
                const found = await findDefinition(config.repos, paket, nomor, repoId);
                store.delete(keyFor(found.repoId));
                return ok({ repoId: found.repoId, judul: found.definition.judul, jumlahLangkah: found.definition.steps.length });
            }
            case 'report': {
                if (typeof body.passed !== 'boolean') throw new HttpError(400, 'Hasil uji (passed) wajib berupa true atau false.');
                const log = typeof body.log === 'string' ? body.log.slice(0, MAX_LOG_CHARS) : '';
                if (store.size >= MAX_RESULTS) {
                    const oldest = store.keys().next().value;
                    if (oldest !== undefined) store.delete(oldest);
                }
                store.set(keyFor(repoId ?? ''), { passed: body.passed, log, at: Date.now() });
                return ok();
            }
            case 'status': {
                const result = store.get(keyFor(repoId ?? ''));
                if (!result) return ok({ done: false });
                return ok({ done: true, passed: result.passed, log: result.log });
            }
            default:
                throw new HttpError(400, 'Aksi tidak dikenal.');
        }
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal memproses uji browser'), 500);
    }
}

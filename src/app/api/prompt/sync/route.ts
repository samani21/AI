import { readProjects } from '@/lib/config';
import { hasMarker } from '@/lib/promptDoc';
import { localDate, refreshHeader } from '@/lib/promptHeader';
import { applySync, planSync } from '@/lib/promptSync';
import { buildState, listTargets, readDocs, writeDoc } from '@/lib/promptStore';
import { isTargetName, toTarget } from '@/lib/promptTypes';
import { HttpError, errorMessage, fail, ok } from '@/lib/response';

interface SyncRequest {
    target?: unknown;
    apply?: unknown;
    tabId?: unknown;
    sections?: unknown;
}

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as SyncRequest;
        const target = typeof body.target === 'string' ? body.target : '';
        if (!isTargetName(target)) throw new HttpError(400, 'Nama target tidak valid.');

        const docs = await readDocs();
        const text = docs?.[target] ?? '';
        if (text.trim() === '') throw new HttpError(400, `Prompt ${target} belum diimpor.`);

        const snap = await readProjects();
        const tabId = typeof body.tabId === 'string' ? body.tabId : '';
        if (tabId && tabId !== snap.activeTabId) {
            throw new HttpError(409, 'Tab aktif sudah berpindah sejak pratinjau. Tekan Sinkron lagi untuk memeriksa ulang.');
        }
        const repo = snap.config.repos.find((r) => toTarget(r.id) === target);
        if (!repo) {
            throw new HttpError(
                400,
                `Target ${target} bukan repo di project aktif (${snap.config.project}). Pindah ke tab project yang memuat repo ini, lalu coba lagi.`,
            );
        }

        const ctx = { project: snap.config.project, repo, scan: null, date: localDate() };
        const sections = planSync(text, ctx);

        if (body.apply !== true) {
            return ok({ target, repoId: repo.id, project: snap.config.project, tabId: snap.activeTabId, sections });
        }

        const wanted = Array.isArray(body.sections) ? body.sections.filter((s): s is string => typeof s === 'string') : [];
        const changeable = sections.filter((s) => s.status !== 'sama').map((s) => s.id);
        const chosen = wanted.filter((id) => changeable.includes(id));
        if (chosen.length === 0) throw new HttpError(400, 'Tidak ada bagian berbeda yang dipilih.');

        const { text: next, applied } = applySync(text, ctx, chosen);
        // Tanggal "Diperbarui" ikut hari ini; versi tidak diubah karena sinkron tidak menulis entri CHANGELOG.
        const stamped = refreshHeader(next, ctx.date, false);
        if (hasMarker(stamped)) throw new HttpError(400, 'Hasil sinkron memuat penanda PROMPPANEL; dibatalkan.');

        const backupFile = await writeDoc(target, stamped);
        const after = await readDocs();
        return ok({ target, applied, backupFile, state: buildState(after, listTargets(after)) });
    } catch (err: unknown) {
        if (err instanceof HttpError) return fail(err.message, err.status);
        return fail(errorMessage(err, 'Gagal menyinkronkan prompt'), 500);
    }
}

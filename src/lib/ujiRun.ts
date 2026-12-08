// Khusus browser: menjalankan satu uji dari hash URL (#uji=paket.nomor) dan melanjutkannya setelah halaman dimuat ulang.
import type { PlannedStep } from './browserSteps';
import { callUji, sleep, ujiHash, ujiId, type ApiLike, type UjiReadResponse, type UjiRef } from './ujiBot';
import { createProbe, runDomStep } from './ujiDom';

const RUN_KEY = 'bot-uji-run';
const START_DELAY_MS = 400;
/** Uji yang tertinggal di sessionStorage lebih lama dari ini dianggap basi dan dimulai dari awal. */
const STALE_RUN_MS = 10 * 60 * 1000;

export interface UjiView {
    id: string;
    judul: string;
    total: number;
    /** Indeks langkah yang sedang atau akan dikerjakan (mulai 0). */
    index: number;
    logs: string[];
    phase: 'starting' | 'running' | 'done';
    passed: boolean | null;
}

interface StoredRun {
    id: string;
    repoId: string;
    judul: string;
    steps: PlannedStep[];
    index: number;
    logs: string[];
    startedAt: number;
}

export interface UjiRunOptions {
    ref: UjiRef;
    repoId?: string;
    isCancelled: () => boolean;
    onUpdate: (view: UjiView) => void;
}

function isStoredRun(value: unknown): value is StoredRun {
    if (typeof value !== 'object' || value === null) return false;
    const v = value as Record<string, unknown>;
    return (
        typeof v.id === 'string' &&
        typeof v.repoId === 'string' &&
        typeof v.judul === 'string' &&
        typeof v.index === 'number' &&
        typeof v.startedAt === 'number' &&
        Array.isArray(v.steps) &&
        Array.isArray(v.logs)
    );
}

function readStored(): StoredRun | null {
    try {
        const raw = sessionStorage.getItem(RUN_KEY);
        if (!raw) return null;
        const parsed: unknown = JSON.parse(raw);
        return isStoredRun(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

function writeStored(run: StoredRun | null): void {
    try {
        if (run) sessionStorage.setItem(RUN_KEY, JSON.stringify(run));
        else sessionStorage.removeItem(RUN_KEY);
    } catch {
        // Penyimpanan ditolak: uji tetap jalan, tetapi tidak bisa lanjut setelah halaman dimuat ulang.
    }
}

/** Hapus hash uji dari alamat supaya muat ulang tidak mengulang uji. */
function clearHash(): void {
    try {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    } catch {
        // Tidak kritis.
    }
}

function viewOf(run: StoredRun, phase: UjiView['phase'], passed: boolean | null): UjiView {
    return { id: run.id, judul: run.judul, total: run.steps.length, index: run.index, logs: [...run.logs], phase, passed };
}

async function sendReport(ref: UjiRef, repoId: string, passed: boolean, log: string): Promise<boolean> {
    try {
        const res = await callUji<ApiLike>({ action: 'report', paket: ref.paket, nomor: ref.nomor, repoId, passed, log });
        return res.success;
    } catch {
        return false;
    }
}

async function finish(run: StoredRun, ref: UjiRef, passed: boolean, onUpdate: (view: UjiView) => void): Promise<void> {
    writeStored(null);
    run.logs.push(`Halaman terakhir: ${window.location.pathname}`);
    const sent = await sendReport(ref, run.repoId, passed, run.logs.join('\n'));
    if (!sent) run.logs.push('Hasil tidak terkirim ke bot.');
    onUpdate(viewOf(run, 'done', passed));
    clearHash();
}

async function executeSteps(run: StoredRun, ref: UjiRef, isCancelled: () => boolean, onUpdate: (view: UjiView) => void): Promise<void> {
    const probe = createProbe();
    try {
        while (run.index < run.steps.length) {
            if (isCancelled()) return;
            const { label, step } = run.steps[run.index];
            const number = run.index + 1;
            onUpdate(viewOf(run, 'running', null));

            if (step.kind === 'open') {
                const target = new URL(step.target, window.location.origin);
                if (target.origin !== window.location.origin) {
                    run.logs.push(`[GAGAL] ${number}. ${label}: alamat di luar bot ditolak.`);
                    await finish(run, ref, false, onUpdate);
                    return;
                }
                const samePage = target.pathname === window.location.pathname && target.search === window.location.search;
                run.logs.push(`[LULUS] ${number}. ${label}${samePage ? ' (sudah di halaman ini)' : ''}`);
                run.index += 1;
                writeStored(run);
                if (samePage) continue;
                // Halaman dimuat ulang: pelari di halaman berikutnya melanjutkan dari langkah sesudah ini.
                // Alamat dikirim sebagai URL lengkap (bukan teks relatif) dan tetap muat ulang penuh.
                target.hash = ujiHash(ref, run.repoId);
                window.location.assign(target.href);
                return;
            }

            try {
                await runDomStep(step, probe);
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : 'Langkah gagal';
                run.logs.push(`[GAGAL] ${number}. ${label}: ${message}`);
                const rest = run.steps.length - number;
                if (rest > 0) run.logs.push(`${rest} langkah berikutnya dilewati.`);
                await finish(run, ref, false, onUpdate);
                return;
            }
            if (isCancelled()) return;
            run.logs.push(`[LULUS] ${number}. ${label}`);
            run.index += 1;
            writeStored(run);
        }
        await finish(run, ref, true, onUpdate);
    } finally {
        probe.dispose();
    }
}

/** Titik masuk: dipanggil sekali per muat halaman bila alamatnya memuat #uji=... */
export async function runUjiFromHash(options: UjiRunOptions): Promise<void> {
    const { ref, repoId, isCancelled, onUpdate } = options;
    const id = ujiId(ref);

    // Jeda singkat: halaman sempat tergambar, dan pemasangan ganda React Strict Mode di mode dev berhenti sebelum bertindak.
    await sleep(START_DELAY_MS);
    if (isCancelled()) return;

    let run = readStored();
    if (!run || run.id !== id || Date.now() - run.startedAt > STALE_RUN_MS) {
        onUpdate({ id, judul: '', total: 0, index: 0, logs: ['Mengambil berkas uji dari bot...'], phase: 'starting', passed: null });
        const data = await callUji<UjiReadResponse>({ action: 'read', paket: ref.paket, nomor: ref.nomor, repoId });
        if (isCancelled()) return;
        if (!data.success || !data.definition || !data.repoId) {
            const message = data.message ?? 'Berkas uji tidak bisa dibaca.';
            await sendReport(ref, repoId ?? '', false, message);
            onUpdate({ id, judul: '', total: 0, index: 0, logs: [message], phase: 'done', passed: false });
            clearHash();
            return;
        }
        run = {
            id,
            repoId: data.repoId,
            judul: data.definition.judul,
            steps: data.definition.steps,
            index: 0,
            logs: [`Uji ${id}: ${data.definition.judul}`],
            startedAt: Date.now(),
        };
        writeStored(run);
    }

    await executeSteps(run, ref, isCancelled, onUpdate);
}

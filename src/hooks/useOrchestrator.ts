'use client';

import { useMemo, useRef, useState } from 'react';
import { cleanBaseUrl, isLocalBaseUrl } from '@/lib/baseUrl';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import { savePostmanPath } from '@/lib/postmanStorage';
import { planStepCommands, type TestRunResponse } from '@/lib/testCommand';
import { callUji, parseUjiRef, sleep, ujiHash, type UjiStartResponse, type UjiStatusResponse } from '@/lib/ujiBot';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import type {
  ApiResponse,
  ApplyResponse,
  ApplyResultItem,
  AuditResponse,
  AuditRuleResult,
  BotConfig,
  BrowserTestResponse,
  PostmanSummary,
  RunnerResponse,
  TestSide,
} from '@/lib/types';

type StatusMap = Record<string, boolean>;
type StatusState = Record<TestSide, StatusMap>;

/** Batas menunggu hasil uji browser, dan jeda antar pengecekan hasil. */
const UJI_TIMEOUT_MS = 180000;
const UJI_POLL_MS = 1500;

interface OverrideCheck {
  /** Alamat rapi dari isian Orkestrator; null bila isian kosong atau tidak valid. */
  url: string | null;
  /** Pesan salah; kosong bila isian kosong atau valid. */
  error: string;
}

/**
 * `tabId` = id tab project aktif; path koleksi hasil Terapkan disimpan untuk tab ini saja.
 * `initialStatuses` = status uji tersimpan yang dipulihkan saat area kerja dibuka.
 */
export function useOrchestrator(
  parsed: ParsedClaudeResponse,
  config: BotConfig,
  tabId: string,
  initialStatuses: StatusState = {},
) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [applyResults, setApplyResults] = useState<ApplyResultItem[]>([]);
  const [terminalLogs, setTerminalLogs] = useState('');
  const [auditResults, setAuditResults] = useState<Record<string, AuditRuleResult[]>>({});
  const [postmanResults, setPostmanResults] = useState<PostmanSummary | null>(null);
  const [statuses, setStatuses] = useState<StatusState>(initialStatuses);
  // Alamat dasar uji per repo yang diketik di Orkestrator. Kosong = pakai URL dev repo di Pengaturan.
  const [baseUrls, setBaseUrls] = useState<Record<string, string>>({});
  // Uji browser yang sedang menunggu hasil. Tidak memakai busyAction, jadi tombol tidak berputar dan tombol lain tetap aktif.
  const ujiRunning = useRef<Set<string>>(new Set());

  const postmanFile = useMemo(() => parsed.files.find((f) => f.target === 'POSTMAN'), [parsed.files]);
  const repoName = (id: string) => config.repos.find((r) => r.id === id)?.name ?? id;

  const setSideStatuses = (side: TestSide, updater: (prev: StatusMap) => StatusMap) =>
    setStatuses((prev) => ({ ...prev, [side]: updater(prev[side] ?? {}) }));

  const setBaseUrl = (repoId: string, value: string) => setBaseUrls((prev) => ({ ...prev, [repoId]: value }));

  /** Periksa isian alamat dasar: kosong dibiarkan, selain localhost atau 127.0.0.1 ditolak. */
  const checkOverride = (repoId: string): OverrideCheck => {
    const raw = (baseUrls[repoId] ?? '').trim();
    if (!raw) return { url: null, error: '' };
    const clean = cleanBaseUrl(raw);
    if (!clean || !isLocalBaseUrl(clean)) {
      return { url: null, error: 'Alamat dasar uji harus berupa http atau https ke localhost atau 127.0.0.1, mis. localhost:3000.' };
    }
    return { url: clean, error: '' };
  };

  /** Satu tempat untuk busy-state + penanganan error jaringan. */
  const withBusy = async (key: string, task: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await task();
    } catch (err) {
      setTerminalLogs(`[ERROR ${key}]\n${errorMessage(err, 'Terjadi kesalahan tak terduga')}`);
    } finally {
      setBusyAction(null);
    }
  };

  /** Bersihkan hasil Terapkan, Postman, dan audit. Status uji ikut catatan tersimpan, jadi tidak disentuh di sini. */
  const reset = () => {
    setApplyResults([]);
    setPostmanResults(null);
    setAuditResults({});
  };

  /** Kosongkan semua status Lulus dan Gagal (dipakai saat catatan diganti atau dibersihkan). */
  const clearStatuses = () => setStatuses({});

  const applyFiles = async () => {
    if (parsed.files.length === 0) return;
    await withBusy('APPLY', async () => {
      setApplyResults([]);
      const data = await postJson<ApplyResponse>('/api/apply', { files: parsed.files });
      if (!data.success) {
        setTerminalLogs(`[ERROR APPLY]\n${data.message}`);
        return;
      }
      const results = data.results ?? [];
      setApplyResults(results);
      // Halaman Postman baru terbuka setelah koleksi benar-benar tertulis ke repo.
      const applied = results.find((r) => r.target === 'POSTMAN' && r.status === 'ok');
      if (applied) savePostmanPath(tabId, applied.path);
    });
  };

  const runCheck = (repoId: string) =>
    withBusy(`CHECK:${repoId}`, async () => {
      setTerminalLogs(`Menjalankan cek kode ${repoName(repoId)}...\n`);
      const data = await postJson<RunnerResponse>('/api/test-runner', { mode: 'CHECK', repoId });
      setTerminalLogs(data.log || data.message || 'Selesai.');
    });

  const runSeed = (seedCommand: string, key: 'SEED' | 'SEED_CLEAN' = 'SEED') =>
    withBusy(key, async () => {
      setTerminalLogs(`Menjalankan ${seedCommand}...\n`);
      const data = await postJson<RunnerResponse>('/api/test-runner', { mode: 'SEED', seedCommand });
      setTerminalLogs(data.log || data.message || 'Selesai.');
    });

  const runPostman = () =>
    withBusy('POSTMAN', async () => {
      setTerminalLogs('Menjalankan Postman (Newman)...\n');
      const data = await postJson<RunnerResponse>('/api/test-runner', {
        mode: 'POSTMAN',
        postmanRelPath: postmanFile?.path,
      });

      if (!data.postman) {
        setTerminalLogs(data.log || data.message || 'Selesai.');
        return;
      }

      setPostmanResults(data.postman);
      if (data.postman.failedAssertions === 0) {
        for (const repo of config.repos.filter((r) => r.role === 'backend')) {
          setSideStatuses(repo.id, () =>
            Object.fromEntries((parsed.tests[repo.id] ?? []).map((t) => [t.number, true])),
          );
        }
      }
      const passedCount = data.postman.totalAssertions - data.postman.failedAssertions;
      const totalRequests = data.postman.totalRequests;
      const requestPart =
        totalRequests === undefined
          ? ''
          : `, ${totalRequests - (data.postman.failedRequests ?? 0)}/${totalRequests} request berhasil`;
      setTerminalLogs(`Postman Selesai: ${passedCount}/${data.postman.totalAssertions} assertion lulus${requestPart}.`);
    });

  const runAudit = (repoId: string) =>
    withBusy(`AUDIT:${repoId}`, async () => {
      setAuditResults((prev) => {
        const next = { ...prev };
        delete next[repoId];
        return next;
      });
      const data = await postJson<AuditResponse>('/api/fe-audit', { repoId });
      if (!data.success || !data.summary) {
        setTerminalLogs(`[ERROR AUDIT]\n${data.message}`);
        return;
      }
      const summary = data.summary;
      setAuditResults((prev) => ({ ...prev, [repoId]: summary }));
      setTerminalLogs(
        summary.every((r) => r.passed)
          ? `[AUDIT ${repoName(repoId)}] BERSIH! Semua ${summary.length} aturan regex lulus tanpa pelanggaran.`
          : `[AUDIT ${repoName(repoId)}] Ditemukan pelanggaran aturan. Cek panel detail di atas.`,
      );
    });

  const runBrowser = (repoId: string, item: ParsedTestItem) =>
    withBusy(`CHROME:${repoId}:${item.number}`, async () => {
      const override = checkOverride(repoId);
      if (override.error) {
        setTerminalLogs(`[ERROR uji #${item.number}]\n${override.error}`);
        return;
      }
      setTerminalLogs(
        `Membuka Chrome untuk uji #${item.number}: ${item.title}...\n` +
          (override.url ? `Alamat dasar: ${override.url}\n` : '') +
          'Bila diminta login, login manual di jendela Chrome.\n',
      );
      const data = await postJson<BrowserTestResponse>('/api/test-fe-browser', {
        testTitle: item.title,
        testStepText: item.raw,
        repoId,
        baseUrl: override.url ?? undefined,
      });
      setSideStatuses(repoId, (prev) => ({ ...prev, [item.number]: Boolean(data.passed) }));
      setTerminalLogs(`[Uji #${item.number} - ${data.passed ? 'LULUS' : 'PERLU CEK'}]\n${data.log}`);
    });

  /** Isi uji browser: buka tab baru yang menjalankan berkas uji-bot, lalu tunggu hasilnya dikirim balik. */
  const execUji = async (repoId: string, item: ParsedTestItem) => {
    const ref = parseUjiRef(item.raw);
    if (!ref) {
      setTerminalLogs(`Uji #${item.number} tidak punya Langkah "Browser: jalankan uji-bot/<paket>-<nomor>.json".`);
      return;
    }

    const override = checkOverride(repoId);
    if (override.error) {
      setTerminalLogs(`[ERROR uji #${item.number}]\n${override.error}`);
      return;
    }
    // Urutan alamat: isian Orkestrator, URL dev repo di Pengaturan, lalu alamat bot ini (perilaku lama).
    const repoUrl = cleanBaseUrl(config.repos.find((r) => r.id === repoId)?.devUrl ?? '');
    const base = override.url ?? repoUrl ?? window.location.origin;

    // Tab dibuka dulu selagi masih di dalam klik supaya tidak diblokir pop-up; alamatnya diisi setelah berkas uji lolos validasi.
    const tab = window.open('about:blank', '_blank');
    const started = await callUji<UjiStartResponse>({
      action: 'start',
      tabId,
      repoId,
      paket: ref.paket,
      nomor: ref.nomor,
    });
    if (!started.success) {
      tab?.close();
      setTerminalLogs(`[ERROR uji #${item.number}]\n${started.message ?? 'Berkas uji tidak bisa disiapkan.'}`);
      return;
    }

    const url = `${base}/${ujiHash(ref, repoId)}`;
    if (tab) tab.location.href = url;
    setTerminalLogs(
      `Uji #${item.number}: ${started.judul ?? item.title} (${started.jumlahLangkah ?? 0} langkah)\n` +
        `Alamat tab: ${url}\n` +
        (tab
          ? 'Berjalan di tab baru. Menunggu hasil...\n'
          : `Pop-up diblokir browser. Buka alamat di atas di tab baru.\nMenunggu hasil...\n`),
    );

    const deadline = Date.now() + UJI_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await sleep(UJI_POLL_MS);
      const status = await callUji<UjiStatusResponse>({
        action: 'status',
        tabId,
        repoId,
        paket: ref.paket,
        nomor: ref.nomor,
      });
      if (!status.success) {
        setTerminalLogs(`[ERROR uji #${item.number}]\n${status.message ?? 'Hasil uji tidak bisa dibaca.'}`);
        return;
      }
      if (status.done) {
        const passed = Boolean(status.passed);
        setSideStatuses(repoId, (prev) => ({ ...prev, [item.number]: passed }));
        setTerminalLogs(`[Uji #${item.number} - ${passed ? 'LULUS' : 'GAGAL'}]\n${status.log ?? ''}`);
        return;
      }
      if (tab?.closed) {
        setTerminalLogs(`Tab uji #${item.number} ditutup sebelum hasil masuk. Klik Buka di browser lagi untuk mengulang.`);
        return;
      }
    }
    setTerminalLogs(`Waktu habis: hasil uji #${item.number} tidak masuk dalam ${UJI_TIMEOUT_MS / 60000} menit.`);
  };

  /** Tombol "Buka di browser": tanpa busy-state, jadi tombol tidak berputar dan tombol lain tidak ikut nonaktif. */
  const runUji = async (repoId: string, item: ParsedTestItem) => {
    const key = `UJI:${repoId}:${item.number}`;
    // Uji yang sama masih menunggu hasil: abaikan klik berikutnya supaya tidak membuka tab ganda.
    if (ujiRunning.current.has(key)) return;
    ujiRunning.current.add(key);
    try {
      await execUji(repoId, item);
    } catch (err) {
      setTerminalLogs(`[ERROR ${key}]\n${errorMessage(err, 'Terjadi kesalahan tak terduga')}`);
    } finally {
      ujiRunning.current.delete(key);
    }
  };

  /** Tombol Play: jalankan perintah di baris Langkah; berhasil = Lulus, gagal = Gagal. */
  const runTest = (repoId: string, item: ParsedTestItem) =>
    withBusy(`TEST:${repoId}:${item.number}`, async () => {
      const plan = planStepCommands(item.raw);
      if (plan.commands.length === 0) {
        setTerminalLogs(plan.blocked ?? `Uji #${item.number} bukan perintah terminal, jadi tidak bisa dijalankan dengan Play.`);
        return;
      }
      setTerminalLogs(`Menjalankan uji #${item.number}: ${item.title}\n${plan.commands.map((c) => `> ${c}`).join('\n')}\n`);
      const data = await postJson<TestRunResponse>('/api/test-runner', {
        mode: 'TEST',
        repoId,
        commands: plan.commands,
      });
      const passed = data.passed;
      if (!data.success || passed === undefined) {
        setTerminalLogs(`[ERROR uji #${item.number}]\n${data.message ?? 'Perintah tidak bisa dijalankan.'}`);
        return;
      }
      setSideStatuses(repoId, (prev) => ({ ...prev, [item.number]: passed }));
      setTerminalLogs(`[Uji #${item.number} - ${passed ? 'LULUS' : 'GAGAL'}]\n${data.log ?? ''}`);
    });

  const setStatus = (side: TestSide, number: string, value: boolean) =>
    setSideStatuses(side, (prev) => ({ ...prev, [number]: value }));

  const markAll = (side: TestSide, value: boolean) => {
    const list = parsed.tests[side] ?? [];
    setSideStatuses(side, () => Object.fromEntries(list.map((t) => [t.number, value])));
  };

  /** `onDone` dipanggil sekali setelah selesai (berhasil atau gagal), dipakai untuk toast. */
  const saveToDocs = (onDone?: (success: boolean, message: string) => void) =>
    withBusy('WRITE_DOCS', async () => {
      // Catatan: item yang belum disentuh dianggap lulus (perilaku asli dipertahankan).
      const tests = Object.fromEntries(
        Object.entries(parsed.tests).map(([side, list]) => [
          side,
          list.map((t) => ({ ...t, passed: statuses[side]?.[t.number] ?? true })),
        ]),
      );

      let data: ApiResponse;
      try {
        data = await postJson<ApiResponse>('/api/write-test-logs', {
          packageTitle: parsed.packageTitle,
          tests,
          untestedNotes: parsed.untestedNotes,
        });
      } catch (err) {
        const message = errorMessage(err, 'Gagal mencatat hasil uji');
        setTerminalLogs(`[ERROR WRITE_DOCS]\n${message}`);
        onDone?.(false, message);
        return;
      }
      setTerminalLogs(data.message ?? '');
      onDone?.(data.success, data.message ?? '');
    });

  return {
    busyAction,
    applyResults,
    terminalLogs,
    auditResults,
    postmanResults,
    postmanFile,
    statuses,
    baseUrls,
    setBaseUrl,
    reset,
    clearStatuses,
    applyFiles,
    runCheck,
    runSeed,
    runPostman,
    runAudit,
    runBrowser,
    runUji,
    runTest,
    setStatus,
    markAll,
    saveToDocs,
  };
}

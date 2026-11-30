'use client';

import { useMemo, useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import { savePostmanPath } from '@/lib/postmanStorage';
import type { ParsedClaudeResponse, ParsedTestItem } from '@/lib/claudeParser';
import type {
  ApiResponse,
  ApplyResponse,
  ApplyResultItem,
  AuditResponse,
  AuditRuleResult,
  BrowserTestResponse,
  PostmanSummary,
  RunnerResponse,
  TestMode,
  TestSide,
} from '@/lib/types';

type StatusMap = Record<string, boolean>;
type StatusState = Record<TestSide, StatusMap>;

const EMPTY_STATUSES: StatusState = { BE: {}, FE: {} };

export function useOrchestrator(parsed: ParsedClaudeResponse) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [applyResults, setApplyResults] = useState<ApplyResultItem[]>([]);
  const [terminalLogs, setTerminalLogs] = useState('');
  const [auditResults, setAuditResults] = useState<AuditRuleResult[] | null>(null);
  const [postmanResults, setPostmanResults] = useState<PostmanSummary | null>(null);
  const [statuses, setStatuses] = useState<StatusState>(EMPTY_STATUSES);

  const postmanFile = useMemo(() => parsed.files.find((f) => f.target === 'POSTMAN'), [parsed.files]);

  const setSideStatuses = (side: TestSide, updater: (prev: StatusMap) => StatusMap) =>
    setStatuses((prev) => ({ ...prev, [side]: updater(prev[side]) }));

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

  const reset = () => {
    setApplyResults([]);
    setPostmanResults(null);
    setAuditResults(null);
    setStatuses(EMPTY_STATUSES);
  };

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
      if (applied) savePostmanPath(applied.path);
    });
  };

  const runTestStep = (mode: TestMode, seedCommand?: string) =>
    withBusy(mode, async () => {
      setTerminalLogs(`Menjalankan ${mode}...\n`);
      const data = await postJson<RunnerResponse>('/api/test-runner', {
        mode,
        postmanRelPath: postmanFile?.path,
        seedCommand,
      });

      if (!data.postman) {
        setTerminalLogs(data.log || data.message || 'Selesai.');
        return;
      }

      setPostmanResults(data.postman);
      if (data.postman.failedAssertions === 0) {
        setSideStatuses('BE', () => Object.fromEntries(parsed.beTests.map((t) => [t.number, true])));
      }
      const passedCount = data.postman.totalAssertions - data.postman.failedAssertions;
      setTerminalLogs(`Postman Selesai: ${passedCount}/${data.postman.totalAssertions} assertion lulus.`);
    });

  const runFeAudit = () =>
    withBusy('FE_AUDIT', async () => {
      setAuditResults(null);
      const data = await postJson<AuditResponse>('/api/fe-audit');
      if (!data.success || !data.summary) {
        setTerminalLogs(`[ERROR AUDIT]\n${data.message}`);
        return;
      }
      setAuditResults(data.summary);
      setTerminalLogs(
        data.summary.every((r) => r.passed)
          ? '[AUDIT D2 FE] BERSIH! Semua 4 aturan regex lulus tanpa pelanggaran.'
          : '[AUDIT D2 FE] Ditemukan pelanggaran aturan gaya/any. Cek panel detail di atas.',
      );
    });

  const runFeBrowserTest = (item: ParsedTestItem) =>
    withBusy(`FE_BROWSER_${item.number}`, async () => {
      setTerminalLogs(`Membuka Chrome untuk Uji FE #${item.number}: ${item.title}...\n`);
      const data = await postJson<BrowserTestResponse>('/api/test-fe-browser', {
        testTitle: item.title,
        testStepText: item.raw,
      });
      setSideStatuses('FE', (prev) => ({ ...prev, [item.number]: Boolean(data.passed) }));
      setTerminalLogs(`[Uji FE #${item.number} - ${data.passed ? 'LULUS' : 'PERLU CEK'}]\n${data.log}`);
    });

  const setStatus = (side: TestSide, number: string, value: boolean) =>
    setSideStatuses(side, (prev) => ({ ...prev, [number]: value }));

  const markAll = (side: TestSide, value: boolean) => {
    const list = side === 'BE' ? parsed.beTests : parsed.feTests;
    setSideStatuses(side, () => Object.fromEntries(list.map((t) => [t.number, value])));
  };

  const saveToDocs = () =>
    withBusy('WRITE_DOCS', async () => {
      // Catatan: item yang belum disentuh dianggap lulus (perilaku asli dipertahankan).
      const withStatus = (tests: ParsedTestItem[], side: TestSide) =>
        tests.map((t) => ({ ...t, passed: statuses[side][t.number] ?? true }));

      const data = await postJson<ApiResponse>('/api/write-test-logs', {
        packageTitle: parsed.packageTitle,
        beTests: withStatus(parsed.beTests, 'BE'),
        feTests: withStatus(parsed.feTests, 'FE'),
        untestedNotes: parsed.untestedNotes,
      });
      setTerminalLogs(data.message ?? '');
    });

  return {
    busyAction,
    applyResults,
    terminalLogs,
    auditResults,
    postmanResults,
    postmanFile,
    statuses,
    reset,
    applyFiles,
    runTestStep,
    runFeAudit,
    runFeBrowserTest,
    setStatus,
    markAll,
    saveToDocs,
  };
}
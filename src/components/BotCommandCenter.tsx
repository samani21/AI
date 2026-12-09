'use client';

import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ActionBar, scrollToStep, type BarAction } from '@/components/ActionBar';
import { AppHeader } from '@/components/AppHeader';
import { ApplyFilesCard } from '@/components/ApplyFilesCard';
import { OutputPanel } from '@/components/OutputPanel';
import { PasteCard } from '@/components/PasteCard';
import { ProjectTabs } from '@/components/ProjectTabs';
import { SettingsPanel } from '@/components/SettingsPanel';
import { SetupWizard } from '@/components/SetupWizard';
import { StepShell } from '@/components/StepShell';
import { TestListCard } from '@/components/TestListCard';
import { Toast, useToast } from '@/components/Toast';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useOrchestrator } from '@/hooks/useOrchestrator';
import { parseClaudeOutput, type ParsedClaudeResponse } from '@/lib/claudeParser';
import { buildReport } from '@/lib/report';
import {
  clearRepoNotes,
  countTests,
  loadNotes,
  repoPayload,
  saveRepoNotes,
  testSignature,
  type LoadedNotes,
  type SavedNotes,
} from '@/lib/testNotesStorage';
import type { BotConfig, RepoConfig } from '@/lib/types';

interface WorkspaceProps {
  config: BotConfig;
  setConfig: Dispatch<SetStateAction<BotConfig>>;
  saving: boolean;
  save: (next?: BotConfig) => Promise<boolean>;
  tabsBar: ReactNode;
  /** Id tab project aktif (dipakai untuk menyimpan path koleksi Postman dan catatan uji per project). */
  tabId: string;
}

interface BodyProps extends WorkspaceProps {
  /** Catatan uji yang terbaca dari repo saat area kerja dibuka. */
  initial: LoadedNotes;
}

const STEP_TITLES = ['Jawaban Claude', 'Terapkan file ke repo', 'Catat hasil uji'] as const;

/** Tanda isi catatan satu repo; '' = repo itu tidak punya catatan. */
function signatureOf(
  saved: SavedNotes | null,
  statuses: Record<string, Record<string, boolean>>,
  repoId: string,
): string {
  const payload = repoPayload(saved, statuses[repoId], repoId);
  return payload ? JSON.stringify(payload) : '';
}

function WorkspaceBody({ config, setConfig, saving, save, tabsBar, tabId, initial }: BodyProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [rerunSetup, setRerunSetup] = useState(false);
  const [rawClaudeText, setRawClaudeText] = useState('');
  const [chosenTab, setChosenTab] = useState('');
  // Langkah yang dibuka sendiri oleh pengguna (selain yang terbuka otomatis).
  const [manualOpen, setManualOpen] = useState<Record<number, boolean>>({});
  const { toast, show } = useToast();

  // Catatan uji terakhir milik project ini, dibaca dari folder tiap repo saat area kerja dibuka.
  const [saved, setSaved] = useState<SavedNotes | null>(initial.saved);
  // Sidik jari uji di teks tempelan yang sengaja disembunyikan setelah "Bersihkan catatan".
  const [hiddenSig, setHiddenSig] = useState('');

  const parsed = useMemo(() => parseClaudeOutput(rawClaudeText, config.repos), [rawClaudeText, config.repos]);
  const parsedHasTests = countTests(parsed.tests) > 0;
  const showParsed = parsedHasTests && testSignature(parsed.tests) !== hiddenSig;
  const savedSig = saved ? testSignature(saved.tests) : '';

  // Tampilan yang dipakai Orkestrator: uji dari teks tempelan bila ada, kalau tidak catatan tersimpan.
  const view = useMemo<ParsedClaudeResponse>(() => {
    if (showParsed) return parsed;
    const tests = Object.fromEntries(config.repos.map((r) => [r.id, saved?.tests[r.id] ?? []]));
    return {
      ...parsed,
      packageTitle: saved?.packageTitle ?? parsed.packageTitle,
      untestedNotes: saved?.untestedNotes ?? '',
      tests,
    };
  }, [showParsed, parsed, saved, config.repos]);

  const bot = useOrchestrator(view, config, tabId, initial.statuses);
  const report = useMemo(() => buildReport(view, bot.statuses), [view, bot.statuses]);

  // Isi yang sudah sama dengan berkas di repo, supaya tidak menulis ulang tanpa perubahan.
  const syncedRef = useRef<Record<string, string>>(
    Object.fromEntries(config.repos.map((r) => [r.id, signatureOf(initial.saved, initial.statuses, r.id)])),
  );
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  // Tulis catatan dan status ke uji-catatan.json tiap repo bila berubah; tanpa uji, berkasnya dihapus.
  useEffect(() => {
    for (const repo of config.repos) {
      if (!repo.path.trim()) continue;
      const payload = repoPayload(saved, bot.statuses[repo.id], repo.id);
      const sig = payload ? JSON.stringify(payload) : '';
      if ((syncedRef.current[repo.id] ?? '') === sig) continue;
      syncedRef.current[repo.id] = sig;
      queueRef.current = queueRef.current.then(async () => {
        const result = payload
          ? await saveRepoNotes(tabId, repo.id, payload)
          : await clearRepoNotes(tabId, repo.id);
        if (!result.ok) {
          // Hapus tanda supaya dicoba lagi pada perubahan berikutnya.
          delete syncedRef.current[repo.id];
          show(`Catatan uji ${repo.name} gagal disimpan ke repo. ${result.message}`.trim(), 'error');
        }
      });
    }
  }, [saved, bot.statuses, config.repos, tabId, show]);

  // Tab aktif: pilihan pengguna bila masih valid, kalau tidak repo pertama yang punya uji.
  const activeTab = config.repos.some((r) => r.id === chosenTab)
    ? chosenTab
    : (config.repos.find((r) => (view.tests[r.id]?.length ?? 0) > 0)?.id ?? config.repos[0]?.id ?? '');

  const handleSaveConfig = async () => {
    if (await save()) setShowSettings(false);
  };

  // Semua teks jawaban masuk lewat sini: bila isi ujinya baru, catatan diganti dan status dikosongkan.
  const changeRaw = (text: string) => {
    setRawClaudeText(text);
    const next = parseClaudeOutput(text, config.repos);
    if (countTests(next.tests) === 0) return;
    if (testSignature(next.tests) === savedSig) return;
    setSaved({ packageTitle: next.packageTitle, untestedNotes: next.untestedNotes, tests: next.tests });
    setHiddenSig('');
    bot.clearStatuses();
  };

  // Bersihkan jawaban yang ditempel dan hasil Terapkan. Catatan uji tersimpan tetap ada.
  const handleClear = () => {
    setRawClaudeText('');
    setManualOpen({});
    bot.reset();
  };

  const handleClearNotes = () => {
    setSaved(null);
    setHiddenSig(parsedHasTests ? testSignature(parsed.tests) : '');
    bot.clearStatuses();
    show('Catatan hasil uji dibersihkan.', 'success');
  };

  // Catat hasil uji, lalu beri tahu lewat toast supaya jelas tombolnya sudah bekerja.
  const handleSaveDocs = () =>
    bot.saveToDocs((success, message) =>
      show(message || (success ? 'Hasil uji dicatat.' : 'Gagal mencatat hasil uji.'), success ? 'success' : 'error'),
    );

  // Baca clipboard langsung. Dipakai tombol Tempel di kartu 1 dan di bilah bawah.
  const handlePasteClipboard = async (): Promise<boolean> => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return false;
      changeRaw(text);
      return true;
    } catch {
      return false;
    }
  };

  const handleBarPaste = async () => {
    if (await handlePasteClipboard()) return;
    // Clipboard ditolak: bawa pengguna ke kotak teks supaya bisa tempel manual.
    scrollToStep(1);
    document.getElementById('claude-input')?.focus();
  };

  const openStep = (n: number) => setManualOpen((m) => ({ ...m, [n]: true }));
  const closeStep = (n: number) =>
    setManualOpen((m) => {
      const next = { ...m };
      delete next[n];
      return next;
    });

  // Buka dulu, tunggu dua frame supaya isinya sudah tampil, baru gulir.
  const jumpToStep = (n: number) => {
    openStep(n);
    requestAnimationFrame(() => requestAnimationFrame(() => scrollToStep(n)));
  };

  if (!config.setupDone || rerunSetup) {
    return (
      <div>
        {tabsBar}
        <SetupWizard
          initial={config}
          saving={saving}
          onFinish={async (next) => {
            const done = await save(next);
            if (done) setRerunSetup(false);
            return done;
          }}
          onCancel={rerunSetup ? () => setRerunSetup(false) : undefined}
        />
      </div>
    );
  }

  const busy = bot.busyAction !== null;
  const hasText = rawClaudeText.trim().length > 0;
  const pastedTests = countTests(parsed.tests);
  const totalTests = countTests(view.tests);
  const hasTests = totalTests > 0;
  const okCount = bot.applyResults.filter((r) => r.status === 'ok').length;
  const errCount = bot.applyResults.length - okCount;
  const applied = bot.applyResults.length > 0;
  const hasLogFile = config.repos.some((r) => Boolean(r.testLogFile));

  let pass = 0;
  let fail = 0;
  for (const side of Object.values(bot.statuses)) {
    for (const value of Object.values(side ?? {})) {
      if (value === true) pass += 1;
      else if (value === false) fail += 1;
    }
  }
  const marked = pass + fail > 0;

  const stepsDone = [hasText, applied, marked];

  // Satu aksi berikutnya yang paling masuk akal, ditampilkan di bilah bawah.
  let current = 0;
  let action: BarAction;
  if (!hasText && !hasTests) {
    action = { kind: 'paste', label: 'Tempel jawaban', onClick: handleBarPaste };
  } else if (hasText && parsed.files.length > 0 && !applied) {
    current = 1;
    action = {
      kind: 'apply',
      label: `Terapkan ${parsed.files.length} file`,
      onClick: bot.applyFiles,
      loading: bot.busyAction === 'APPLY',
      disabled: busy,
    };
  } else if (hasTests) {
    current = 2;
    action = {
      kind: 'record',
      label: 'Catat hasil',
      onClick: handleSaveDocs,
      loading: bot.busyAction === 'WRITE_DOCS',
      disabled: busy || !hasLogFile,
    };
  } else {
    action = { kind: 'wait', label: 'Belum ada file atau uji', onClick: () => undefined, disabled: true };
  }

  const summaries = [
    hasText ? `${parsed.files.length} file, ${pastedTests} uji dikenali` : 'Belum ada jawaban',
    applied
      ? `${okCount} berhasil${errCount > 0 ? `, ${errCount} gagal` : ''}`
      : parsed.files.length > 0
        ? `${parsed.files.length} file menunggu`
        : 'Belum ada file',
    marked ? `${pass} lulus, ${fail} gagal` : hasTests ? `${totalTests} uji menunggu` : 'Belum ada uji',
  ];

  // Terbuka otomatis: langkah sekarang. Langkah 2 tetap terbuka bila ada file yang gagal diterapkan.
  const autoOpen = (n: number) => n === current + 1 || (n === 2 && errCount > 0);

  const stepProps = (n: number) => {
    const auto = autoOpen(n);
    return {
      step: n,
      title: STEP_TITLES[n - 1],
      summary: summaries[n - 1],
      done: stepsDone[n - 1],
      open: auto || manualOpen[n] === true,
      canClose: !auto && manualOpen[n] === true,
      onOpen: () => openStep(n),
      onClose: () => closeStep(n),
    };
  };

  return (
    <div className="min-h-dvh">
      <AppHeader config={config} tabs={tabsBar} onOpenSettings={() => setShowSettings(true)} />

      {initial.warning && (
        <p className="mx-auto max-w-6xl px-4 pt-3 text-xs text-fail sm:px-6">
          Catatan uji sebagian gagal dibaca dari repo: {initial.warning}
        </p>
      )}

      {/* HP: satu kolom + panel bawah. Desktop (lg): rel progres di kiri, langkah di kanan. */}
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="lg:sticky lg:top-28">
          <ActionBar done={stepsDone} current={current} action={action} onJump={jumpToStep} />
        </aside>

        <main className="min-w-0 space-y-3 pb-44 sm:space-y-4 lg:pb-16">
          <StepShell {...stepProps(1)}>
            <PasteCard
              value={rawClaudeText}
              parsed={parsed}
              repos={config.repos}
              onChange={changeRaw}
              onClear={handleClear}
              onPasteClipboard={handlePasteClipboard}
            />
          </StepShell>

          <StepShell {...stepProps(2)}>
            <ApplyFilesCard
              files={parsed.files}
              skipped={parsed.skipped}
              repos={config.repos}
              results={bot.applyResults}
              busy={bot.busyAction === 'APPLY'}
              disabled={bot.busyAction !== null}
              onApply={bot.applyFiles}
            />
          </StepShell>

          <StepShell {...stepProps(3)}>
            <TestListCard
              parsed={view}
              repos={config.repos}
              chromeEnabled={config.features.chrome}
              activeTab={activeTab}
              statuses={bot.statuses}
              busyAction={bot.busyAction}
              report={report}
              baseUrl={bot.baseUrls[activeTab] ?? ''}
              onBaseUrlChange={bot.setBaseUrl}
              onTabChange={setChosenTab}
              onRunBrowser={bot.runBrowser}
              onRunTest={bot.runTest}
              onRunUji={bot.runUji}
              onSetStatus={bot.setStatus}
              onMarkAll={bot.markAll}
              onSaveDocs={handleSaveDocs}
              onClearNotes={handleClearNotes}
              onNotify={show}
            />
            <OutputPanel logs={bot.terminalLogs} busyAction={bot.busyAction} />
          </StepShell>
        </main>
      </div>

      <SettingsPanel
        open={showSettings}
        config={config}
        saving={saving}
        onChange={setConfig}
        onSave={handleSaveConfig}
        onClose={() => setShowSettings(false)}
        onRerunSetup={() => {
          setShowSettings(false);
          setRerunSetup(true);
        }}
      />

      <Toast toast={toast} />
    </div>
  );
}

/** Membaca catatan uji dari folder repo lebih dulu, baru menampilkan area kerja. */
function Workspace(props: WorkspaceProps) {
  const { tabId } = props;
  // Repo yang dibaca ditetapkan sekali saat area kerja dibuka.
  const [initialRepos] = useState<RepoConfig[]>(props.config.repos);
  const [initial, setInitial] = useState<LoadedNotes | null>(null);

  useEffect(() => {
    let alive = true;
    loadNotes(tabId, initialRepos).then((result) => {
      if (alive) setInitial(result);
    });
    return () => {
      alive = false;
    };
  }, [tabId, initialRepos]);

  if (!initial) {
    return <div className="grid min-h-dvh place-items-center text-sm text-muted">Memuat catatan uji...</div>;
  }
  return <WorkspaceBody {...props} initial={initial} />;
}

export function BotCommandCenter() {
  const { config, setConfig, loaded, saving, save, tabs, activeTabId, tabBusy, addTab, switchTab, renameTab, closeTab } =
    useBotConfig();

  if (!loaded) {
    return <div className="grid min-h-dvh place-items-center text-sm text-muted">Memuat...</div>;
  }

  const tabsBar = (
    <ProjectTabs
      tabs={tabs}
      activeId={activeTabId}
      busy={tabBusy}
      onSelect={switchTab}
      onAdd={addTab}
      onRename={renameTab}
      onClose={closeTab}
    />
  );

  // key = tab aktif: pindah tab membuat ulang seluruh state area kerja (konteks bersih).
  return (
    <Workspace
      key={activeTabId}
      config={config}
      setConfig={setConfig}
      saving={saving}
      save={save}
      tabsBar={tabsBar}
      tabId={activeTabId}
    />
  );
}

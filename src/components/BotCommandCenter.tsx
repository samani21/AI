'use client';

import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ActionBar, scrollToStep, type BarAction } from '@/components/ActionBar';
import { AppHeader } from '@/components/AppHeader';
import { ApplyFilesCard } from '@/components/ApplyFilesCard';
import { PasteCard } from '@/components/PasteCard';
import { ProjectTabs } from '@/components/ProjectTabs';
import { RunnerCard } from '@/components/RunnerCard';
import { SettingsPanel } from '@/components/SettingsPanel';
import { SetupWizard } from '@/components/SetupWizard';
import { StepShell } from '@/components/StepShell';
import { TestListCard } from '@/components/TestListCard';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useOrchestrator } from '@/hooks/useOrchestrator';
import { parseClaudeOutput } from '@/lib/claudeParser';
import { buildReport } from '@/lib/report';
import type { BotConfig } from '@/lib/types';

interface WorkspaceProps {
  config: BotConfig;
  setConfig: Dispatch<SetStateAction<BotConfig>>;
  saving: boolean;
  save: (next?: BotConfig) => Promise<boolean>;
  tabsBar: ReactNode;
  /** Id tab project aktif (dipakai untuk menyimpan path koleksi Postman per project). */
  tabId: string;
}

const STEP_TITLES = ['Jawaban Claude', 'Terapkan file ke repo', 'Jalankan pengujian', 'Catat hasil uji'] as const;

function Workspace({ config, setConfig, saving, save, tabsBar, tabId }: WorkspaceProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [rerunSetup, setRerunSetup] = useState(false);
  const [rawClaudeText, setRawClaudeText] = useState('');
  const [chosenTab, setChosenTab] = useState('');
  // Langkah yang dibuka sendiri oleh pengguna (selain yang terbuka otomatis).
  const [manualOpen, setManualOpen] = useState<Record<number, boolean>>({});

  const parsed = useMemo(() => parseClaudeOutput(rawClaudeText, config.repos), [rawClaudeText, config.repos]);
  const bot = useOrchestrator(parsed, config, tabId);
  const report = useMemo(() => buildReport(parsed, bot.statuses), [parsed, bot.statuses]);

  // Tab aktif: pilihan pengguna bila masih valid, kalau tidak repo pertama yang punya uji.
  const activeTab = config.repos.some((r) => r.id === chosenTab)
    ? chosenTab
    : (config.repos.find((r) => (parsed.tests[r.id]?.length ?? 0) > 0)?.id ?? config.repos[0]?.id ?? '');

  const handleSaveConfig = async () => {
    if (await save()) setShowSettings(false);
  };

  const handleClear = () => {
    setRawClaudeText('');
    setManualOpen({});
    bot.reset();
  };

  // Baca clipboard langsung. Dipakai tombol Tempel di kartu 1 dan di bilah bawah.
  const handlePasteClipboard = async (): Promise<boolean> => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return false;
      setRawClaudeText(text);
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
            const saved = await save(next);
            if (saved) setRerunSetup(false);
            return saved;
          }}
          onCancel={rerunSetup ? () => setRerunSetup(false) : undefined}
        />
      </div>
    );
  }

  const busy = bot.busyAction !== null;
  const hasText = rawClaudeText.trim().length > 0;
  const totalTests = Object.values(parsed.tests).reduce((sum, list) => sum + list.length, 0);
  const hasTests = totalTests > 0;
  const okCount = bot.applyResults.filter((r) => r.status === 'ok').length;
  const errCount = bot.applyResults.length - okCount;
  const applied = bot.applyResults.length > 0;
  const checked = Boolean(bot.terminalLogs);
  const hasLogFile = config.repos.some((r) => Boolean(r.testLogFile));
  const checkRepo = config.repos.find((r) => r.checkCommands.some((c) => c.trim()));

  let pass = 0;
  let fail = 0;
  for (const side of Object.values(bot.statuses)) {
    for (const value of Object.values(side ?? {})) {
      if (value === true) pass += 1;
      else if (value === false) fail += 1;
    }
  }
  const marked = pass + fail > 0;

  const stepsDone = [hasText, applied, checked, marked];

  // Satu aksi berikutnya yang paling masuk akal, ditampilkan di bilah bawah.
  let current = 0;
  let action: BarAction;
  if (!hasText) {
    action = { kind: 'paste', label: 'Tempel jawaban', onClick: handleBarPaste };
  } else if (parsed.files.length > 0 && !applied) {
    current = 1;
    action = {
      kind: 'apply',
      label: `Terapkan ${parsed.files.length} file`,
      onClick: bot.applyFiles,
      loading: bot.busyAction === 'APPLY',
      disabled: busy,
    };
  } else if (!checked && checkRepo) {
    current = 2;
    action = {
      kind: 'check',
      label: 'Cek kode',
      onClick: () => bot.runCheck(checkRepo.id),
      loading: bot.busyAction === `CHECK:${checkRepo.id}`,
      disabled: busy,
    };
  } else if (hasTests) {
    current = 3;
    action = {
      kind: 'record',
      label: 'Catat hasil',
      onClick: bot.saveToDocs,
      loading: bot.busyAction === 'WRITE_DOCS',
      disabled: busy || !hasLogFile,
    };
  } else {
    action = { kind: 'wait', label: 'Belum ada file atau uji', onClick: () => undefined, disabled: true };
  }

  const summaries = [
    hasText ? `${parsed.files.length} file, ${totalTests} uji dikenali` : 'Belum ada jawaban',
    applied
      ? `${okCount} berhasil${errCount > 0 ? `, ${errCount} gagal` : ''}`
      : parsed.files.length > 0
        ? `${parsed.files.length} file menunggu`
        : 'Belum ada file',
    checked ? 'Keluaran tersedia' : 'Belum dijalankan',
    marked ? `${pass} lulus, ${fail} gagal` : hasTests ? `${totalTests} uji menunggu` : 'Belum ada uji',
  ];

  // Terbuka otomatis: langkah sekarang. Langkah 2 tetap terbuka bila ada yang gagal,
  // dan langkah 3 tetap terbuka saat di langkah 4 supaya keluaran cek kode tidak hilang.
  const autoOpen = (n: number) =>
    n === current + 1 || (n === 2 && errCount > 0) || (n === 3 && current === 3);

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
              onChange={setRawClaudeText}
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
            <RunnerCard
              config={config}
              parsed={parsed}
              hasPostmanFile={Boolean(bot.postmanFile)}
              busyAction={bot.busyAction}
              auditResults={bot.auditResults}
              postmanResults={bot.postmanResults}
              terminalLogs={bot.terminalLogs}
              onRunCheck={bot.runCheck}
              onRunSeed={bot.runSeed}
              onRunPostman={bot.runPostman}
              onRunAudit={bot.runAudit}
              onRunBrowser={bot.runBrowser}
            />
          </StepShell>

          <StepShell {...stepProps(4)}>
            <TestListCard
              parsed={parsed}
              repos={config.repos}
              chromeEnabled={config.features.chrome}
              activeTab={activeTab}
              statuses={bot.statuses}
              busyAction={bot.busyAction}
              report={report}
              onTabChange={setChosenTab}
              onRunBrowser={bot.runBrowser}
              onRunTest={bot.runTest}
              onSetStatus={bot.setStatus}
              onMarkAll={bot.markAll}
              onSaveDocs={bot.saveToDocs}
            />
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
    </div>
  );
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

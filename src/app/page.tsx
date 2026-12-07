'use client';

import { useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { ApplyFilesCard } from '@/components/ApplyFilesCard';
import { PasteCard } from '@/components/PasteCard';
import { ProjectTabs } from '@/components/ProjectTabs';
import { RunnerCard } from '@/components/RunnerCard';
import { SettingsPanel } from '@/components/SettingsPanel';
import { SetupWizard } from '@/components/SetupWizard';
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

function Workspace({ config, setConfig, saving, save, tabsBar, tabId }: WorkspaceProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [rerunSetup, setRerunSetup] = useState(false);
  const [rawClaudeText, setRawClaudeText] = useState('');
  const [chosenTab, setChosenTab] = useState('');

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
    bot.reset();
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

  return (
    <div className="min-h-dvh">
      <AppHeader config={config} tabs={tabsBar} onOpenSettings={() => setShowSettings(true)} />

      <main className="mx-auto max-w-7xl px-4 py-4 sm:p-6">
        <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:sticky lg:top-32 lg:col-span-5">
            <PasteCard
              value={rawClaudeText}
              parsed={parsed}
              repos={config.repos}
              onChange={setRawClaudeText}
              onClear={handleClear}
            />
          </div>

          <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
            <ApplyFilesCard
              files={parsed.files}
              skipped={parsed.skipped}
              repos={config.repos}
              results={bot.applyResults}
              busy={bot.busyAction === 'APPLY'}
              disabled={bot.busyAction !== null}
              onApply={bot.applyFiles}
            />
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
          </div>
        </div>
      </main>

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

export default function BotCommandCenter() {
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

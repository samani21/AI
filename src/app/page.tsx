'use client';

import { useMemo, useState } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { ApplyFilesCard } from '@/components/ApplyFilesCard';
import { PasteCard } from '@/components/PasteCard';
import { RunnerCard } from '@/components/RunnerCard';
import { SettingsPanel } from '@/components/SettingsPanel';
import { TestListCard } from '@/components/TestListCard';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useOrchestrator } from '@/hooks/useOrchestrator';
import { parseClaudeOutput } from '@/lib/claudeParser';
import { buildReport } from '@/lib/report';
import type { TestSide } from '@/lib/types';

export default function BotCommandCenter() {
  const { config, setConfig, saving, save } = useBotConfig();
  const [showSettings, setShowSettings] = useState(false);
  const [rawClaudeText, setRawClaudeText] = useState('');
  const [activeTab, setActiveTab] = useState<TestSide>('FE');

  const parsed = useMemo(() => parseClaudeOutput(rawClaudeText), [rawClaudeText]);
  const bot = useOrchestrator(parsed);
  const report = useMemo(() => buildReport(parsed, bot.statuses), [parsed, bot.statuses]);

  const handleSaveConfig = async () => {
    if (await save()) setShowSettings(false);
  };

  const handleClear = () => {
    setRawClaudeText('');
    bot.reset();
  };

  return (
    <div className="min-h-screen">
      <AppHeader config={config} onOpenSettings={() => setShowSettings(true)} />

      <main className="mx-auto max-w-7xl p-6">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:sticky lg:top-6 lg:col-span-5">
            <PasteCard value={rawClaudeText} parsed={parsed} onChange={setRawClaudeText} onClear={handleClear} />
          </div>

          <div className="space-y-5 lg:col-span-7">
            <ApplyFilesCard
              files={parsed.files}
              skipped={parsed.skipped}
              results={bot.applyResults}
              busy={bot.busyAction === 'APPLY'}
              disabled={bot.busyAction !== null}
              onApply={bot.applyFiles}
            />
            <RunnerCard
              parsed={parsed}
              hasPostmanFile={Boolean(bot.postmanFile)}
              busyAction={bot.busyAction}
              auditResults={bot.auditResults}
              postmanResults={bot.postmanResults}
              terminalLogs={bot.terminalLogs}
              onRunStep={bot.runTestStep}
              onRunAudit={bot.runFeAudit}
              onRunBrowser={bot.runFeBrowserTest}
            />
            <TestListCard
              parsed={parsed}
              activeTab={activeTab}
              statuses={bot.statuses}
              busyAction={bot.busyAction}
              report={report}
              onTabChange={setActiveTab}
              onRunBrowser={bot.runFeBrowserTest}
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
      />
    </div>
  );
}

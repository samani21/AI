'use client';

import { useState, type ReactNode } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { ProjectTabs } from '@/components/ProjectTabs';
import { PromptImportCard } from '@/components/PromptImportCard';
import { PromptOverviewCard } from '@/components/PromptOverviewCard';
import { PromptSyncCard } from '@/components/PromptSyncCard';
import { PromptUpdateCard } from '@/components/PromptUpdateCard';
import { useBotConfig } from '@/hooks/useBotConfig';
import { usePromptManager } from '@/hooks/usePromptManager';
import { toTarget } from '@/lib/promptTypes';
import type { BotConfig } from '@/lib/types';

interface WorkspaceProps {
    config: BotConfig;
    tabsBar: ReactNode;
}

function PromptWorkspace({ config, tabsBar }: WorkspaceProps) {
    const [showAll, setShowAll] = useState(false);
    // Target prompt = id repo huruf besar; hanya repo di project aktif yang ditampilkan.
    const scope = showAll ? null : config.repos.map((r) => toTarget(r.id));
    const p = usePromptManager(scope);
    const exists = Boolean(p.state?.exists);
    const targets = p.state?.targets ?? [];
    const copyTargets = targets.filter((t) => (p.state?.docs[t] ?? '').trim() !== '');

    return (
        <div className="min-h-screen">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-7xl p-6">
                {p.notice && (
                    <p
                        role={p.notice.variant === 'error' ? 'alert' : 'status'}
                        className={`mb-5 rounded-md border px-3 py-2 text-xs ${p.notice.variant === 'error'
                            ? 'border-rose-500/40 text-rose-400'
                            : 'border-emerald-500/40 text-emerald-400'
                            }`}
                    >
                        {p.notice.message}
                    </p>
                )}

                <label htmlFor="prompt-show-all" className="mb-5 flex items-center gap-2 text-xs text-muted">
                    <input
                        id="prompt-show-all"
                        type="checkbox"
                        className="size-4 accent-current"
                        checked={showAll}
                        onChange={(e) => setShowAll(e.target.checked)}
                    />
                    <span>
                        Tampilkan prompt semua project
                        {p.hidden > 0 ? ` (${p.hidden} prompt project lain disembunyikan)` : ''}
                    </span>
                </label>

                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                    <div className="space-y-5 lg:col-span-5">
                        <PromptOverviewCard
                            state={p.state}
                            loading={p.loading}
                            busy={p.busy}
                            onCopy={p.copyPrompt}
                            onDelete={p.deleteTarget}
                            onSync={p.openSync}
                        />
                        {p.sync && (
                            <PromptSyncCard
                                sync={p.sync}
                                busy={p.busy}
                                onToggle={p.toggleSync}
                                onSelectAll={p.selectAllSync}
                                onApply={p.runSync}
                                onClose={p.closeSync}
                            />
                        )}
                        <PromptImportCard
                            targets={targets}
                            value={p.importText}
                            busy={p.busy === 'IMPORT'}
                            onChange={p.setImportText}
                            onImport={p.importDocs}
                        />
                    </div>
                    <div className="lg:col-span-7">
                        <PromptUpdateCard
                            text={p.updateText}
                            busy={p.busy}
                            preview={p.preview}
                            exists={exists}
                            copyTargets={copyTargets}
                            onChange={p.setUpdateText}
                            onCheck={p.checkUpdate}
                            onApply={p.applyUpdate}
                            onCopyText={p.copyText}
                            onCopyPrompt={p.copyPrompt}
                        />
                    </div>
                </div>
            </main>
        </div>
    );
}

export default function PromptPage() {
    const { config, loaded, tabs, activeTabId, tabBusy, addTab, switchTab, renameTab, closeTab } = useBotConfig();

    if (!loaded) {
        return <div className="grid min-h-screen place-items-center text-sm text-muted">Memuat...</div>;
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

    // key = tab aktif: pindah tab memuat ulang prompt, pratinjau Sinkron, dan isian project yang dipilih.
    return <PromptWorkspace key={activeTabId} config={config} tabsBar={tabsBar} />;
}

'use client';

import { useState, type ReactNode } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { ProjectTabs } from '@/components/ProjectTabs';
import { TaskListCard } from '@/components/TaskListCard';
import { TaskPasteCard } from '@/components/TaskPasteCard';
import { TaskRepoSelect } from '@/components/TaskRepoSelect';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useTasks } from '@/hooks/useTasks';
import type { BotConfig } from '@/lib/types';

interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif: daftar tugas terpisah untuk tiap tab. */
    tabId: string;
    tabsBar: ReactNode;
}

function TasksWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const [repoPick, setRepoPick] = useState('');
    // Pilihan yang tidak ada di project ini (atau belum dipilih) jatuh ke repo pertama.
    const repoId = config.repos.some((r) => r.id === repoPick) ? repoPick : (config.repos[0]?.id ?? '');
    const t = useTasks(tabId, repoId);

    return (
        <div className="min-h-dvh">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-5xl space-y-5 p-6">
                <TaskRepoSelect repos={config.repos} value={repoId} disabled={t.busy} onChange={setRepoPick} />
                <TaskPasteCard busy={t.busy} notice={t.notice} onImport={t.importText} onAdd={t.add} />
                <TaskListCard
                    tasks={t.tasks}
                    loading={t.loading}
                    busy={t.busy}
                    onStatus={t.setStatus}
                    onPriority={t.setPriority}
                    onNote={t.setNote}
                    onRemove={t.remove}
                    onClearDone={t.clearDone}
                />
            </main>
        </div>
    );
}

export function TasksView() {
    const { config, loaded, tabs, activeTabId, tabBusy, addTab, switchTab, renameTab, closeTab } = useBotConfig();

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

    // key = tab aktif: pindah tab memuat ulang daftar tugas project yang dipilih.
    return <TasksWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

'use client';

import { useState, type ReactNode } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { DoingTasksCard } from '@/components/DoingTasksCard';
import { FileCopyList } from '@/components/FileCopyList';
import { FileRequestCard } from '@/components/FileRequestCard';
import { PendingTasksCard } from '@/components/PendingTasksCard';
import { ProjectTabs } from '@/components/ProjectTabs';
import { PromptCopyCard } from '@/components/PromptCopyCard';
import { TaskRepoSelect } from '@/components/TaskRepoSelect';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useFileCopy } from '@/hooks/useFileCopy';
import { usePromptManager } from '@/hooks/usePromptManager';
import { useTasks } from '@/hooks/useTasks';
import type { BotConfig } from '@/lib/types';

interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif; dikirim ke route supaya tidak membaca repo atau tugas project yang salah. */
    tabId: string;
    tabsBar: ReactNode;
}

function Banner({ error, message }: { error: boolean; message: string }) {
    return (
        <p
            role={error ? 'alert' : 'status'}
            className={`mb-3 rounded-md border px-3 py-2 text-xs ${
                error ? 'border-rose-500/40 text-rose-400' : 'border-emerald-500/40 text-emerald-400'
            }`}
        >
            {message}
        </p>
    );
}

function BuatPromptWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const p = usePromptManager();
    const fc = useFileCopy(config.repos, tabId);
    const [taskRepoPick, setTaskRepoPick] = useState('');
    // Pilihan yang tidak ada di project ini (atau belum dipilih) jatuh ke repo pertama.
    const taskRepoId = config.repos.some((r) => r.id === taskRepoPick)
        ? taskRepoPick
        : (config.repos[0]?.id ?? '');
    const t = useTasks(tabId, taskRepoId);

    const copyTargets = (p.state?.targets ?? []).filter((x) => (p.state?.docs[x] ?? '').trim() !== '');
    const hasRepos = config.repos.length > 0;

    return (
        <div className="min-h-dvh">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-7xl p-6">
                <div className="mb-2">
                    {p.notice && <Banner error={p.notice.variant === 'error'} message={p.notice.message} />}
                    {fc.notice && <Banner error={fc.notice.variant === 'error'} message={fc.notice.message} />}
                    {t.notice && <Banner error={!t.notice.ok} message={t.notice.text} />}
                </div>

                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                    <div className="min-w-0 space-y-5 lg:col-span-5">
                        <PromptCopyCard targets={copyTargets} loading={p.loading} onCopy={p.copyPrompt} />
                        {hasRepos && (
                            <FileRequestCard
                                text={fc.text}
                                repos={config.repos}
                                repoId={fc.repoId}
                                request={fc.request}
                                busy={fc.busy}
                                onText={fc.setText}
                                onRepo={fc.setRepoId}
                                onRead={fc.read}
                                onClear={fc.clear}
                            />
                        )}
                        <TaskRepoSelect
                            repos={config.repos}
                            value={taskRepoId}
                            disabled={t.busy}
                            onChange={setTaskRepoPick}
                        />
                        <PendingTasksCard tasks={t.tasks} loading={t.loading} busy={t.busy} onStatus={t.setStatus} />
                    </div>
                    <div className="min-w-0 space-y-5 lg:col-span-7">
                        <DoingTasksCard tasks={t.tasks} loading={t.loading} busy={t.busy} onStatus={t.setStatus} />
                        {hasRepos ? (
                            <FileCopyList
                                files={fc.files}
                                repoTag={fc.readTag}
                                readyCount={fc.readyCount}
                                copied={fc.copied}
                                onCopy={fc.copyOne}
                                onCopyAll={fc.copyAll}
                            />
                        ) : (
                            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-muted">
                                Project ini belum punya repo. Selesaikan setup di halaman Orkestrator dulu.
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}

export function BuatPromptView() {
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

    // key = tab aktif: pindah tab memuat ulang prompt, tugas, dan hasil baca berkas project yang dipilih.
    return <BuatPromptWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

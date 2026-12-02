'use client';

import type { ReactNode } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { FileCopyList } from '@/components/FileCopyList';
import { FileRequestCard } from '@/components/FileRequestCard';
import { ProjectTabs } from '@/components/ProjectTabs';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useFileCopy } from '@/hooks/useFileCopy';
import type { BotConfig } from '@/lib/types';

interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif; dikirim ke route supaya tidak membaca repo project yang salah. */
    tabId: string;
    tabsBar: ReactNode;
}

function SalinWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const fc = useFileCopy(config.repos, tabId);

    return (
        <div className="min-h-screen">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-7xl p-6">
                {fc.notice && (
                    <p
                        role={fc.notice.variant === 'error' ? 'alert' : 'status'}
                        className={`mb-5 rounded-md border px-3 py-2 text-xs ${
                            fc.notice.variant === 'error'
                                ? 'border-rose-500/40 text-rose-400'
                                : 'border-emerald-500/40 text-emerald-400'
                        }`}
                    >
                        {fc.notice.message}
                    </p>
                )}

                {config.repos.length === 0 ? (
                    <div className="rounded-lg border border-line bg-panel p-6 text-sm text-muted">
                        Project ini belum punya repo. Selesaikan setup di halaman Orkestrator dulu.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                        <div className="lg:col-span-5">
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
                        </div>
                        <div className="lg:col-span-7">
                            <FileCopyList
                                files={fc.files}
                                repoTag={fc.readTag}
                                readyCount={fc.readyCount}
                                copied={fc.copied}
                                onCopy={fc.copyOne}
                                onCopyAll={fc.copyAll}
                            />
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default function SalinPage() {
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

    // key = tab aktif: pindah tab membuat ulang state halaman (daftar dan hasil baca project lain tidak terbawa).
    return <SalinWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

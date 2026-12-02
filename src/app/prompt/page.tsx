'use client';

import { AppHeader } from '@/components/AppHeader';
import { PromptImportCard } from '@/components/PromptImportCard';
import { PromptOverviewCard } from '@/components/PromptOverviewCard';
import { PromptSyncCard } from '@/components/PromptSyncCard';
import { PromptUpdateCard } from '@/components/PromptUpdateCard';
import { usePromptManager } from '@/hooks/usePromptManager';

export default function PromptPage() {
    const p = usePromptManager();
    const exists = Boolean(p.state?.exists);
    const targets = p.state?.targets ?? [];
    const copyTargets = targets.filter((t) => (p.state?.docs[t] ?? '').trim() !== '');

    return (
        <div className="min-h-screen">
            <AppHeader />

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

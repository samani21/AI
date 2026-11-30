'use client';

import { AppHeader } from '@/components/AppHeader';
import { PromptImportCard } from '@/components/PromptImportCard';
import { PromptOverviewCard } from '@/components/PromptOverviewCard';
import { PromptUpdateCard } from '@/components/PromptUpdateCard';
import { usePromptManager } from '@/hooks/usePromptManager';

export default function PromptPage() {
    const p = usePromptManager();
    const exists = Boolean(p.state?.exists);
    const canvasExists = Boolean(p.state?.canvas.trim());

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
                        <PromptOverviewCard state={p.state} loading={p.loading} onCopy={p.copyPrompt} />
                        <PromptImportCard
                            exists={exists}
                            fe={p.importFe}
                            be={p.importBe}
                            canvas={p.importCanvas}
                            busy={p.busy === 'IMPORT'}
                            onChangeFe={p.setImportFe}
                            onChangeBe={p.setImportBe}
                            onChangeCanvas={p.setImportCanvas}
                            onImport={p.importDocs}
                        />
                    </div>
                    <div className="lg:col-span-7">
                        <PromptUpdateCard
                            text={p.updateText}
                            busy={p.busy}
                            preview={p.preview}
                            exists={exists}
                            canvasExists={canvasExists}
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
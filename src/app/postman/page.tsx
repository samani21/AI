'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { PostmanEnvPanel } from '@/components/PostmanEnvPanel';
import { PostmanPathForm } from '@/components/PostmanPathForm';
import { PostmanRequestCard } from '@/components/PostmanRequestCard';
import { PostmanResults } from '@/components/PostmanResults';
import { PostmanToolbar } from '@/components/PostmanToolbar';
import { useBotConfig } from '@/hooks/useBotConfig';
import { usePostmanEditor } from '@/hooks/usePostmanEditor';
import { usePostmanEnv } from '@/hooks/usePostmanEnv';
import type { PostmanRequestInfo } from '@/lib/types';

/** Kelompokkan per folder, diurutkan numerik (01, 03, ... 35). */
function groupByFolder(requests: PostmanRequestInfo[]): [string, PostmanRequestInfo[]][] {
    const map = new Map<string, PostmanRequestInfo[]>();
    for (const req of requests) {
        const name = req.folder || '(tanpa folder)';
        map.set(name, [...(map.get(name) ?? []), req]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
}

export default function PostmanPage() {
    const { config } = useBotConfig();
    const ed = usePostmanEditor();
    const env = usePostmanEnv();
    const groups = useMemo(() => groupByFolder(ed.requests), [ed.requests]);

    return (
        <div className="min-h-screen">
            <AppHeader config={config} />

            <main className="mx-auto max-w-5xl space-y-5 p-6">
                <PostmanPathForm currentPath={ed.postmanPath} />

                <PostmanEnvPanel
                    vars={env.vars}
                    ready={env.ready}
                    dirty={env.dirty}
                    busy={env.busy}
                    message={env.message}
                    onPatch={env.patch}
                    onAdd={env.add}
                    onRemove={env.remove}
                    onImport={env.importText}
                    onSave={env.save}
                />

                {!ed.postmanPath ? (
                    <div className="rounded-lg border border-line bg-panel p-6 text-sm text-muted">
                        Belum ada koleksi yang dibuka. Isi path file collection di repo BE pada kolom di atas, atau tempel jawaban
                        Claude di halaman Orkestrator lalu tekan &quot;Terapkan&quot;.
                    </div>
                ) : (
                    <>
                        <PostmanToolbar
                            postmanPath={ed.postmanPath}
                            total={ed.requests.length}
                            editedCount={ed.editedCount}
                            busyAction={ed.busyAction}
                            includeSecrets={ed.includeSecrets}
                            onToggleSecrets={ed.setIncludeSecrets}
                            onRun={ed.run}
                            onSave={ed.save}
                            onReload={ed.reload}
                            onExport={ed.exportFile}
                        />

                        <PostmanResults summary={ed.summary} log={ed.log} />

                        {ed.loading && (
                            <div className="flex items-center gap-2 text-xs text-muted">
                                <Loader2 className="size-4 animate-spin text-sun" aria-hidden />
                                Memuat koleksi...
                            </div>
                        )}
                        {ed.loadError && <p className="text-xs text-fail">{ed.loadError}</p>}

                        <div className="space-y-3">
                            {groups.map(([folder, items]) => (
                                <details key={folder} className="overflow-hidden rounded-lg border border-line bg-panel">
                                    <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-xs font-semibold hover:bg-raised/50">
                                        <span className="text-fg">{folder}</span>
                                        <span className="text-muted">
                                            {items.length} request
                                            {items.some((r) => ed.isEdited(r)) ? `, ${items.filter((r) => ed.isEdited(r)).length} diubah` : ''}
                                        </span>
                                    </summary>
                                    <div className="border-t border-line">
                                        {items.map((req) => {
                                            const draft = ed.draftOf(req);
                                            return (
                                                <PostmanRequestCard
                                                    key={req.key}
                                                    request={req}
                                                    fields={draft.fields}
                                                    raw={draft.raw}
                                                    edited={ed.isEdited(req)}
                                                    busyAction={ed.busyAction}
                                                    onRaw={(v) => ed.setRaw(req, v)}
                                                    onPatchField={(i, patch) => ed.patchField(req, i, patch)}
                                                    onAddField={(kind) => ed.addField(req, kind)}
                                                    onRemoveField={(i) => ed.removeField(req, i)}
                                                    onUpload={(i, file) => ed.uploadFile(req, i, file)}
                                                    onReset={() => ed.resetDraft(req)}
                                                />
                                            );
                                        })}
                                    </div>
                                </details>
                            ))}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
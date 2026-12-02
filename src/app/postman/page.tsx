'use client';

import { useMemo, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { PostmanEnvPanel } from '@/components/PostmanEnvPanel';
import { PostmanPathForm } from '@/components/PostmanPathForm';
import { PostmanPlayButton } from '@/components/PostmanPlayButton';
import { PostmanRequestCard } from '@/components/PostmanRequestCard';
import { PostmanResults } from '@/components/PostmanResults';
import { PostmanToolbar } from '@/components/PostmanToolbar';
import { ProjectTabs } from '@/components/ProjectTabs';
import { useBotConfig } from '@/hooks/useBotConfig';
import { usePostmanEditor } from '@/hooks/usePostmanEditor';
import { usePostmanEnv } from '@/hooks/usePostmanEnv';
import type { BotConfig, PostmanRequestInfo } from '@/lib/types';

const DANGER = /HATI-HATI/i;

interface Group {
    label: string;
    key: string;
    items: PostmanRequestInfo[];
}
interface Section {
    name: string;
    key: string;
    items: PostmanRequestInfo[];
    groups: Group[];
}
interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif: path koleksi dan env Postman terpisah untuk tiap tab. */
    tabId: string;
    tabsBar: ReactNode;
}

/** Folder level atas (01, 03, ... 35, urut numerik) berisi sub-folder. */
function buildSections(requests: PostmanRequestInfo[]): Section[] {
    const sections = new Map<string, Section>();

    for (const req of requests) {
        const top = req.folder.split(' / ')[0] || '(tanpa folder)';
        const topKey = req.folderKey.split('/')[0] ?? '';
        const sectionId = `${topKey}|${top}`;

        let section = sections.get(sectionId);
        if (!section) {
            section = { name: top, key: topKey, items: [], groups: [] };
            sections.set(sectionId, section);
        }
        section.items.push(req);

        let group = section.groups.find((g) => g.key === req.folderKey);
        if (!group) {
            group = { label: req.folder === top ? '' : req.folder.slice(top.length + 3), key: req.folderKey, items: [] };
            section.groups.push(group);
        }
        group.items.push(req);
    }

    return [...sections.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function confirmPlay(label: string, items: PostmanRequestInfo[]): boolean {
    const danger = items.filter((r) => DANGER.test(r.name));
    if (items.length <= 1 && danger.length === 0) return true;

    const lines = [`Jalankan ${label} (${items.length} request)?`];
    if (danger.length > 0) {
        lines.push('', 'Berisi request yang menghapus data:', ...danger.map((r) => `- ${r.name}`));
    }
    return window.confirm(lines.join('\n'));
}

function PostmanWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const env = usePostmanEnv();
    const ed = usePostmanEditor(tabId, {
        onEnvChanged: (note) => {
            void env.reload(note);
        },
    });
    const sections = useMemo(() => buildSections(ed.requests), [ed.requests]);

    const playBlocked = env.dirty;
    const busy = ed.busyAction !== null;
    const isPlaying = (key: string) => ed.busyAction === `PLAY_${key}`;

    const playRequest = (req: PostmanRequestInfo) => {
        if (confirmPlay(req.name, [req])) void ed.play(req.key, req.name);
    };
    const playFolder = (key: string, label: string, items: PostmanRequestInfo[]) => {
        if (confirmPlay(label, items)) void ed.play(key, label);
    };
    const playAll = () => {
        if (confirmPlay('seluruh collection', ed.requests)) void ed.play(undefined, 'Seluruh collection');
    };

    const renderItems = (items: PostmanRequestInfo[]) =>
        items.map((req) => {
            const draft = ed.draftOf(req);
            return (
                <PostmanRequestCard
                    key={req.key}
                    request={req}
                    fields={draft.fields}
                    raw={draft.raw}
                    edited={ed.isEdited(req)}
                    step={ed.stepOf(req)}
                    busyAction={ed.busyAction}
                    playing={isPlaying(req.key)}
                    playBlocked={playBlocked}
                    onRaw={(v) => ed.setRaw(req, v)}
                    onPatchField={(i, patch) => ed.patchField(req, i, patch)}
                    onAddField={(kind) => ed.addField(req, kind)}
                    onRemoveField={(i) => ed.removeField(req, i)}
                    onUpload={(i, file) => ed.uploadFile(req, i, file)}
                    onReset={() => ed.resetDraft(req)}
                    onPlay={() => playRequest(req)}
                />
            );
        });

    return (
        <div className="min-h-screen">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-5xl space-y-5 p-6">
                <PostmanPathForm
                    currentPath={ed.postmanPath}
                    collections={ed.collections}
                    onOpen={ed.openPath}
                    onImport={ed.importCollection}
                />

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

                {env.dirty && (
                    <p className="rounded-md border border-sun/60 px-3 py-2 text-xs text-sun">
                        Env belum disimpan. Tombol Play memakai env yang tersimpan, jadi simpan env dulu.
                    </p>
                )}

                {!ed.postmanPath ? (
                    <div className="rounded-lg border border-line bg-panel p-6 text-sm text-muted">
                        Belum ada koleksi yang dibuka. Pilih collection di atas, impor file collection, isi path-nya, atau tempel
                        jawaban Claude di halaman Orkestrator lalu tekan &quot;Terapkan&quot;.
                    </div>
                ) : (
                    <>
                        <PostmanToolbar
                            postmanPath={ed.postmanPath}
                            total={ed.requests.length}
                            editedCount={ed.editedCount}
                            busyAction={ed.busyAction}
                            includeSecrets={ed.includeSecrets}
                            persistVars={ed.persistVars}
                            blocked={playBlocked}
                            onToggleSecrets={ed.setIncludeSecrets}
                            onTogglePersist={ed.setPersistVars}
                            onRun={playAll}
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
                            {sections.map((section) => {
                                const editedCount = section.items.filter((r) => ed.isEdited(r)).length;
                                const flat = section.groups.length === 1 && section.groups[0]?.label === '';
                                return (
                                    <details key={`${section.key}|${section.name}`} className="overflow-hidden rounded-lg border border-line bg-panel">
                                        <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-xs font-semibold hover:bg-raised/50">
                                            <span className="flex-1 text-fg">{section.name}</span>
                                            <span className="text-muted">
                                                {section.items.length} request{editedCount > 0 ? `, ${editedCount} diubah` : ''}
                                            </span>
                                            {section.key !== '' && (
                                                <PostmanPlayButton
                                                    label={`Jalankan folder ${section.name}`}
                                                    loading={isPlaying(section.key)}
                                                    disabled={playBlocked || busy}
                                                    title={playBlocked ? 'Simpan env dulu' : `Jalankan semua request di ${section.name}`}
                                                    onClick={() => playFolder(section.key, `folder ${section.name}`, section.items)}
                                                />
                                            )}
                                        </summary>

                                        <div className="border-t border-line">
                                            {flat
                                                ? renderItems(section.items)
                                                : section.groups.map((group) =>
                                                    group.label === '' ? (
                                                        <div key={group.key || 'root'}>{renderItems(group.items)}</div>
                                                    ) : (
                                                        <details key={group.key} className="border-b border-line last:border-b-0">
                                                            <summary className="flex cursor-pointer list-none items-center gap-2 bg-ink px-3 py-2 text-xs font-semibold hover:bg-raised/50">
                                                                <span className="flex-1 text-fg">{group.label}</span>
                                                                <span className="text-muted">{group.items.length} request</span>
                                                                <PostmanPlayButton
                                                                    label={`Jalankan folder ${group.label}`}
                                                                    loading={isPlaying(group.key)}
                                                                    disabled={playBlocked || busy}
                                                                    title={playBlocked ? 'Simpan env dulu' : `Jalankan semua request di ${group.label}`}
                                                                    onClick={() => playFolder(group.key, `folder ${group.label}`, group.items)}
                                                                />
                                                            </summary>
                                                            <div className="border-t border-line">{renderItems(group.items)}</div>
                                                        </details>
                                                    ),
                                                )}
                                        </div>
                                    </details>
                                );
                            })}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}

export default function PostmanPage() {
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

    // key = tab aktif: pindah tab memuat ulang path, env, dan daftar koleksi project yang dipilih.
    return <PostmanWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

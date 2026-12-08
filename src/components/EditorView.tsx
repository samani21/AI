'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { FolderTree, Lock, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { CodeEditor } from '@/components/CodeEditor';
import { EditorLogin } from '@/components/EditorLogin';
import { EditorTree } from '@/components/EditorTree';
import { ProjectTabs } from '@/components/ProjectTabs';
import { Toast, useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useEditor } from '@/hooks/useEditor';
import type { BotConfig } from '@/lib/types';

const ENV_NAME = /^\.env(?:\..+)?$/i;
const baseName = (p: string): string => p.slice(p.lastIndexOf('/') + 1);

interface WorkspaceProps {
    config: BotConfig;
    tabId: string;
    tabsBar: ReactNode;
}

function EditorWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const ed = useEditor(tabId, config.repos[0]?.id ?? '');
    const { toast, show } = useToast();
    const [treeOpen, setTreeOpen] = useState(true);
    const repo = config.repos.find((r) => r.id === ed.repoId) ?? config.repos[0];

    // Peringatan browser bila halaman ditutup atau di-refresh saat ada perubahan belum disimpan.
    useEffect(() => {
        if (!ed.dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [ed.dirty]);

    const open = async (path: string) => {
        // Di HP daftar berkas ditutup setelah berkas terbuka; di desktop daftar selalu tampil.
        if (await ed.openFile(path)) setTreeOpen(false);
    };

    const save = async () => {
        const result = await ed.save(false);
        if (!result) return;
        if (result.ok) {
            show(result.message);
            return;
        }
        if (result.conflict && window.confirm(`${result.message} Timpa dengan isi di editor?`)) {
            const again = await ed.save(true);
            if (again) show(again.message, again.ok ? 'success' : 'error');
            return;
        }
        show(result.message, 'error');
    };

    let body: ReactNode;
    if (!repo) {
        body = (
            <Card title="Editor">
                <p className="text-sm text-muted">Project ini belum punya repo. Atur repo di Pengaturan halaman Orkestrator dulu.</p>
            </Card>
        );
    } else if (!ed.token) {
        body = (
            <div className="mx-auto max-w-md">
                <EditorLogin busy={ed.loggingIn} onLogin={ed.login} />
            </div>
        );
    } else {
        const file = ed.file;
        body = (
            <>
                <div className="flex flex-wrap items-center gap-2">
                    <div role="group" aria-label="Repo" className="flex min-w-0 flex-wrap gap-2">
                        {config.repos.map((r) => (
                            <Button
                                key={r.id}
                                size="sm"
                                variant={r.id === repo.id ? 'primary' : 'secondary'}
                                aria-pressed={r.id === repo.id}
                                onClick={() => ed.selectRepo(r.id)}
                            >
                                {r.name}
                            </Button>
                        ))}
                    </div>
                    <div className="flex flex-1 justify-end gap-2">
                        <Button
                            size="sm"
                            className="lg:hidden"
                            aria-expanded={treeOpen}
                            icon={<FolderTree className="size-3.5" aria-hidden />}
                            onClick={() => setTreeOpen((v) => !v)}
                        >
                            {treeOpen ? 'Tutup berkas' : 'Daftar berkas'}
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            icon={<Lock className="size-3.5" aria-hidden />}
                            onClick={ed.lockEditor}
                        >
                            Kunci editor
                        </Button>
                    </div>
                </div>
                <p className="font-mono text-xs break-all text-muted">{repo.path || '(path belum diisi)'}</p>

                <div className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
                    <div className={`${treeOpen ? 'block' : 'hidden'} min-w-0 lg:block`}>
                        <Card
                            title="Berkas"
                            actions={
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label="Muat ulang daftar berkas"
                                    icon={<RefreshCw className="size-3.5" aria-hidden />}
                                    disabled={ed.treeLoading}
                                    onClick={ed.refreshTree}
                                />
                            }
                        >
                            {ed.treeLoading || !ed.tree ? (
                                <p className="text-sm text-muted">Memuat daftar berkas...</p>
                            ) : ed.tree.error ? (
                                <p className="text-sm text-fail">{ed.tree.error}</p>
                            ) : (
                                <>
                                    <EditorTree
                                        nodes={ed.tree.nodes}
                                        activePath={file?.path ?? ''}
                                        openingPath={ed.opening}
                                        onOpen={(p) => void open(p)}
                                    />
                                    {ed.tree.truncated && (
                                        <p className="mt-3 text-xs text-muted">
                                            Daftar dipotong karena terlalu banyak berkas atau folder terlalu dalam.
                                        </p>
                                    )}
                                </>
                            )}
                        </Card>
                    </div>

                    <Card
                        title="Kode"
                        actions={
                            file && (
                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        aria-label="Muat ulang berkas"
                                        icon={<RotateCcw className="size-3.5" aria-hidden />}
                                        disabled={ed.saving || ed.opening !== ''}
                                        onClick={() => void ed.reloadFile()}
                                    >
                                        <span className="hidden sm:inline">Muat ulang</span>
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="primary"
                                        loading={ed.saving}
                                        disabled={!ed.dirty}
                                        icon={<Save className="size-3.5" aria-hidden />}
                                        onClick={() => void save()}
                                    >
                                        Simpan
                                    </Button>
                                </div>
                            )
                        }
                    >
                        {ed.opening ? (
                            <p className="font-mono text-sm break-all text-muted">Membuka {ed.opening}...</p>
                        ) : ed.fileError ? (
                            <p className="text-sm break-all text-fail">{ed.fileError}</p>
                        ) : !file ? (
                            <p className="text-sm text-muted">Pilih berkas di daftar berkas untuk mulai mengedit.</p>
                        ) : (
                            <div className="min-w-0 space-y-3">
                                <p className="flex min-w-0 items-center gap-2 font-mono text-xs text-muted">
                                    <span className="min-w-0 truncate" title={file.path}>
                                        {file.path}
                                    </span>
                                    {ed.dirty && (
                                        <span className="shrink-0 rounded-md bg-sun/15 px-1.5 py-0.5 text-[11px] text-sun">
                                            belum disimpan
                                        </span>
                                    )}
                                </p>
                                {ENV_NAME.test(baseName(file.path)) && (
                                    <p className="text-xs text-fail">Berkas rahasia. Jangan salin isinya ke chat.</p>
                                )}
                                <div className="h-[65dvh] min-h-80 lg:h-[calc(100dvh-22rem)]">
                                    <CodeEditor
                                        label={`Isi ${file.path}`}
                                        value={file.content}
                                        onChange={ed.setContent}
                                        onSave={() => void save()}
                                        onNotice={show}
                                    />
                                </div>
                                <p className="text-xs leading-relaxed text-muted">
                                    Tombol Blok semua, Salin, dan Tempel bisa dipakai di HP. Salin tanpa blok menyalin semua
                                    isi. Di keyboard: Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+S simpan, Tab indentasi, Esc keluar dari
                                    editor. Di Mac pakai Cmd.
                                </p>
                            </div>
                        )}
                    </Card>
                </div>
            </>
        );
    }

    return (
        <div className="min-h-dvh">
            <AppHeader config={config} tabs={tabsBar} />
            <main className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">{body}</main>
            <Toast toast={toast} />
        </div>
    );
}

export function EditorView() {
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

    // key = tab aktif: pindah tab memuat ulang tree dan menutup berkas project sebelumnya.
    return <EditorWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

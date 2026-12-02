'use client';

import { useState, type ReactNode } from 'react';
import { Copy, Loader2, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { DatabaseConnectionForm } from '@/components/DatabaseConnectionForm';
import { DatabaseTableDetail } from '@/components/DatabaseTableDetail';
import { DatabaseTableList } from '@/components/DatabaseTableList';
import { DatabaseTabs } from '@/components/DatabaseTabs';
import { ProjectTabs } from '@/components/ProjectTabs';
import { Button } from '@/components/ui/Button';
import { useBotConfig } from '@/hooks/useBotConfig';
import { useDatabases } from '@/hooks/useDatabases';
import { copyText } from '@/lib/clipboard';
import { formatSchema, formatTable } from '@/lib/dbSchemaText';
import type { BotConfig, DbConnectionInput, DbTable } from '@/lib/types';

type Mode = 'view' | 'new' | 'edit';

interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif: daftar database terpisah untuk tiap tab project. */
    tabId: string;
    tabsBar: ReactNode;
}

function DatabaseWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const db = useDatabases(tabId);
    const [mode, setMode] = useState<Mode>('view');
    const [selected, setSelected] = useState('');
    const [notice, setNotice] = useState('');

    const active = db.connections.find((c) => c.id === db.activeId);
    const schema = active ? db.schemas[active.id] : undefined;
    const error = active ? db.errors[active.id] : undefined;
    const loading = active !== undefined && db.loadingId === active.id;
    const table = schema?.tables.find((t) => t.name === selected);
    const formOpen = mode !== 'view' || (db.ready && db.connections.length === 0);
    const editing = mode === 'edit' ? active : undefined;

    const handleSelectTab = (id: string) => {
        setMode('view');
        setSelected('');
        setNotice('');
        db.select(id);
    };

    const handleSave = async (input: DbConnectionInput): Promise<boolean> => {
        const saved = await db.save(input);
        if (saved) {
            setMode('view');
            setSelected('');
            setNotice('');
        }
        return saved;
    };

    const handleCopy = async (value: string, label: string) => {
        setNotice((await copyText(value)) ? `${label} disalin.` : 'Gagal menyalin ke clipboard.');
    };

    const handleDelete = () => {
        if (!active) return;
        const ok = window.confirm(
            `Hapus tab database "${active.name}"? Hanya koneksi di bot ini yang dihapus, databasenya tidak disentuh.`,
        );
        if (!ok) return;
        setSelected('');
        void db.remove(active.id);
    };

    const copyTable = (t: DbTable) => {
        void handleCopy(formatTable(t), `Struktur ${t.name}`);
    };

    return (
        <div className="min-h-screen">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-7xl space-y-5 p-6">
                <DatabaseTabs
                    connections={db.connections}
                    activeId={mode === 'new' ? '' : db.activeId}
                    busy={db.busy}
                    onSelect={handleSelectTab}
                    onAdd={() => setMode('new')}
                />

                {!db.ready && <p className="text-xs text-muted">Memuat...</p>}

                {formOpen && (
                    <DatabaseConnectionForm
                        key={editing?.id ?? 'new'}
                        initial={editing}
                        busy={db.busy}
                        onSave={handleSave}
                        onCancel={db.connections.length > 0 ? () => setMode('view') : undefined}
                    />
                )}

                {(notice || db.message) && <p className="text-xs text-muted">{notice || db.message}</p>}

                {active && !formOpen && (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="truncate font-display text-sm font-semibold text-fg">{active.database}</h2>
                                <p className="mt-0.5 font-mono text-xs text-muted">
                                    {active.user}@{active.host}:{active.port}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    disabled={!schema}
                                    icon={<Copy className="size-3.5" aria-hidden />}
                                    onClick={() => {
                                        if (schema) void handleCopy(formatSchema(schema), 'Seluruh struktur');
                                    }}
                                >
                                    Salin semua
                                </Button>
                                <Button
                                    loading={loading}
                                    icon={<RefreshCw className="size-3.5" aria-hidden />}
                                    onClick={() => {
                                        void db.reload(active.id);
                                    }}
                                >
                                    Muat ulang
                                </Button>
                                <Button icon={<Pencil className="size-3.5" aria-hidden />} onClick={() => setMode('edit')}>
                                    Ubah
                                </Button>
                                <Button
                                    variant="danger"
                                    disabled={db.busy}
                                    icon={<Trash2 className="size-3.5" aria-hidden />}
                                    onClick={handleDelete}
                                >
                                    Hapus
                                </Button>
                            </div>
                        </div>

                        {error && <p className="rounded-md border border-fail/40 px-3 py-2 text-xs text-fail">{error}</p>}

                        {loading && !schema && (
                            <div className="flex items-center gap-2 text-xs text-muted">
                                <Loader2 className="size-4 animate-spin text-sun" aria-hidden />
                                Membaca struktur database...
                            </div>
                        )}

                        {schema && (
                            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                                <div className="lg:col-span-4">
                                    <DatabaseTableList
                                        tables={schema.tables}
                                        selected={selected}
                                        onSelect={setSelected}
                                        onCopy={copyTable}
                                    />
                                </div>
                                <div className="lg:col-span-8">
                                    {table ? (
                                        <DatabaseTableDetail table={table} onSelect={setSelected} onCopy={copyTable} />
                                    ) : (
                                        <div className="rounded-lg border border-line bg-panel p-6 text-sm text-muted">
                                            Pilih tabel di daftar untuk melihat strukturnya.
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

export default function DatabasePage() {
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

    // key = tab project aktif: pindah tab memuat ulang daftar database project yang dipilih.
    return <DatabaseWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}
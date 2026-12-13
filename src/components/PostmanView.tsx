'use client';

import { useMemo, useRef, useState, type ReactNode } from 'react';
import { AppHeader } from '@/components/AppHeader';
import { PostmanAddFolder } from '@/components/PostmanAddFolder';
import { PostmanAddRequest, type NewRequestInput } from '@/components/PostmanAddRequest';
import { PostmanConfirmDelete } from '@/components/PostmanConfirmDelete';
import { PostmanConfirmPlay } from '@/components/PostmanConfirmPlay';
import { PostmanEnvPanel } from '@/components/PostmanEnvPanel';
import { PostmanLoginPanel } from '@/components/PostmanLogin';
import { PostmanPathForm } from '@/components/PostmanPathForm';
import { PostmanRequestCard, splitUrl, type UsedVar } from '@/components/PostmanRequestCard';
import { PostmanResults } from '@/components/PostmanResults';
import { PostmanSidebar } from '@/components/PostmanSidebar';
import { PostmanToolbar } from '@/components/PostmanToolbar';
import { ProjectTabs } from '@/components/ProjectTabs';
import { useBotConfig } from '@/hooks/useBotConfig';
import { usePostmanEditor } from '@/hooks/usePostmanEditor';
import { usePostmanEnv } from '@/hooks/usePostmanEnv';
import { usePostmanLogin } from '@/hooks/usePostmanLogin';
import type { BotConfig, PostmanEnvName, PostmanField, PostmanHeader, PostmanRequestInfo } from '@/lib/types';

const DANGER = /HATI-HATI/i;
const VAR_RE = /\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g;
const SECRET_KEY_RE = /token|password|secret|key/i;
const ENV_LABEL: Record<PostmanEnvName, string> = { local: 'Local', production: 'Production' };

interface WorkspaceProps {
    config: BotConfig;
    /** Id tab project aktif: path koleksi dan env Postman terpisah untuk tiap tab. */
    tabId: string;
    tabsBar: ReactNode;
}

interface Selection {
    path: string | null;
    key: string;
}

/** Folder tujuan request baru; terikat ke path collection supaya batal sendiri saat pindah collection. */
interface Adding {
    path: string | null;
    folderKey: string;
    label: string;
}

/** Induk folder baru (parentKey kosong = akar collection); terikat ke path collection seperti Adding. */
interface AddingFolder {
    path: string | null;
    parentKey: string;
    label: string;
}

/** Request yang menunggu konfirmasi hapus; terikat ke path collection supaya batal sendiri saat pindah collection. */
interface Removing {
    path: string | null;
    req: PostmanRequestInfo;
}

/** Jalankan yang menunggu konfirmasi; terikat ke path collection supaya batal sendiri saat pindah collection. */
interface PlayPending {
    path: string | null;
    /** Key request atau folder; undefined = seluruh collection. */
    targetKey: string | undefined;
    label: string;
    count: number;
    production: boolean;
    dangerNames: string[];
}

type DraftView = { fields: PostmanField[]; raw: string; url: string; headers: PostmanHeader[] };

/** Nilai bawaan dari Pengaturan; hanya berlaku di env Local. */
function defaultsOf(config: BotConfig): Record<string, string> {
    return {
        baseUrl: config.baseUrl,
        frontendUrl: config.feUrl,
        token: config.tokenPlayer,
        tokenAdmin: config.tokenAdmin,
    };
}

/**
 * Nama variabel {{...}} yang dipakai di URL, isian, dan header aktif sebuah endpoint.
 * Variabel awalan URL (mis. base_url) tidak ikut: itu diatur di env.
 */
function usedKeys(draft: DraftView): string[] {
    const prefixKey = splitUrl(draft.url).prefixKey;
    const found = new Set<string>();
    const texts = [
        draft.url,
        draft.raw,
        ...draft.fields.filter((f) => f.kind === 'text').map((f) => f.value),
        ...draft.headers.filter((h) => h.enabled).map((h) => h.value),
    ];
    for (const text of texts) {
        for (const match of text.matchAll(VAR_RE)) {
            if (match[1] && match[1] !== prefixKey) found.add(match[1]);
        }
    }
    return [...found];
}

/** Request tunggal biasa di env Local tidak perlu konfirmasi; selain itu perlu. */
function needsConfirm(items: PostmanRequestInfo[], production: boolean): boolean {
    const danger = items.some((r) => DANGER.test(r.name));
    return items.length > 1 || danger || production;
}

function PostmanWorkspace({ config, tabId, tabsBar }: WorkspaceProps) {
    const env = usePostmanEnv();
    const ed = usePostmanEditor(tabId, {
        envName: env.envName,
        onEnvChanged: (note, name) => {
            void env.reload(note, name);
        },
    });
    const login = usePostmanLogin({
        envName: env.envName,
        prepare: env.flush,
        saveVars: env.setAndSave,
        onApplied: (note) => {
            void env.reload(note);
        },
    });
    // Pilihan disimpan bersama path collection-nya: pindah collection otomatis membatalkan pilihan.
    const [selection, setSelection] = useState<Selection | null>(null);
    const selectedKey = selection !== null && selection.path === ed.postmanPath ? selection.key : null;
    const [adding, setAdding] = useState<Adding | null>(null);
    const addingHere = adding !== null && adding.path === ed.postmanPath ? adding : null;
    const [addingFolder, setAddingFolder] = useState<AddingFolder | null>(null);
    const addingFolderHere = addingFolder !== null && addingFolder.path === ed.postmanPath ? addingFolder : null;
    const [removing, setRemoving] = useState<Removing | null>(null);
    const removingHere = removing !== null && removing.path === ed.postmanPath ? removing : null;
    const [playPending, setPlayPending] = useState<PlayPending | null>(null);
    const playPendingHere = playPending !== null && playPending.path === ed.postmanPath ? playPending : null;
    const detailRef = useRef<HTMLDivElement | null>(null);

    const production = env.envName === 'production';
    const envLabel = ENV_LABEL[env.envName];
    const defaults = useMemo(() => defaultsOf(config), [config]);
    const envKeys = useMemo(() => env.vars.map((v) => v.key).filter((k) => k !== ''), [env.vars]);
    const selected = ed.requests.find((r) => r.key === selectedKey) ?? null;
    const busy = ed.busyAction !== null;
    const isPlaying = (key: string) => ed.busyAction === `PLAY_${key}`;

    /** Di HP (satu kolom) detail ada di bawah daftar, jadi halaman diturunkan ke sana. */
    const scrollToDetail = () => {
        if (!window.matchMedia('(max-width: 1023px)').matches) return;
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                detailRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
            }),
        );
    };

    const select = (key: string, scroll = true) => {
        setAdding(null);
        setAddingFolder(null);
        setSelection({ path: ed.postmanPath, key });
        if (scroll) scrollToDetail();
    };

    const startAdd = (folderKey: string, label: string) => {
        setAddingFolder(null);
        setAdding({ path: ed.postmanPath, folderKey, label });
        scrollToDetail();
    };

    const startAddFolder = (parentKey: string, label: string) => {
        setAdding(null);
        setAddingFolder({ path: ed.postmanPath, parentKey, label });
        scrollToDetail();
    };

    /** Mengembalikan pesan error untuk ditampilkan di form, atau null bila request sudah ditulis. */
    const submitAdd = async (input: NewRequestInput): Promise<string | null> => {
        if (!addingHere) return 'Folder tujuan belum dipilih.';
        const result = await ed.addRequest({ folderKey: addingHere.folderKey, ...input });
        if (result.error !== null) return result.error;
        if (result.key !== null) select(result.key, false);
        else setAdding(null);
        return null;
    };

    /** Mengembalikan pesan error untuk ditampilkan di form, atau null bila folder sudah ditulis. */
    const submitAddFolder = async (name: string): Promise<string | null> => {
        if (!addingFolderHere) return 'Folder induk belum dipilih.';
        const error = await ed.addFolder({ parentKey: addingFolderHere.parentKey, name });
        if (error !== null) return error;
        setAddingFolder(null);
        return null;
    };

    const startRemove = (req: PostmanRequestInfo) => setRemoving({ path: ed.postmanPath, req });

    /**
     * Mengembalikan pesan error untuk ditampilkan di modal, atau null bila request sudah dihapus.
     * Key request lain bergeser, jadi pilihan dan form tambah dibatalkan.
     */
    const submitRemove = async (): Promise<string | null> => {
        if (!removingHere) return 'Request belum dipilih.';
        const error = await ed.deleteRequest(removingHere.req.key);
        if (error !== null) return error;
        setSelection(null);
        setAdding(null);
        setAddingFolder(null);
        setRemoving(null);
        return null;
    };

    /** Nilai yang dipakai saat Play: env aktif yang tidak kosong, lalu (hanya Local) bawaan Pengaturan. */
    const effective = (key: string): string | undefined => {
        const v = env.vars.find((x) => x.key === key && x.enabled && x.value !== '');
        if (v) return v.value;
        if (production) return undefined;
        return defaults[key] || undefined;
    };

    const usedVarsOf = (draft: DraftView): UsedVar[] =>
        usedKeys(draft).map((key) => {
            const v = env.vars.find((x) => x.key === key);
            const secret = v?.secret ?? SECRET_KEY_RE.test(key);
            const fallback = production ? '' : (defaults[key] ?? '');
            return {
                key,
                value: v?.value ?? '',
                secret,
                placeholder: fallback === '' ? 'belum diisi' : secret ? '(dari Pengaturan)' : fallback,
            };
        });

    /** Env yang belum tersimpan disimpan dulu, supaya Play dan Login memakai isian terbaru. */
    const runPlay = async (key: string | undefined, label: string) => {
        if (!(await env.flush())) return;
        await ed.play(key, label);
    };

    /** Langsung jalan bila tidak perlu konfirmasi; selain itu membuka modal konfirmasi. */
    const askPlay = (targetKey: string | undefined, label: string, items: PostmanRequestInfo[]) => {
        if (!needsConfirm(items, production)) {
            void runPlay(targetKey, label);
            return;
        }
        setPlayPending({
            path: ed.postmanPath,
            targetKey,
            label,
            count: items.length,
            production,
            dangerNames: items.filter((r) => DANGER.test(r.name)).map((r) => r.name),
        });
    };

    const confirmPendingPlay = () => {
        const pending = playPendingHere;
        setPlayPending(null);
        if (pending) void runPlay(pending.targetKey, pending.label);
    };

    const playRequest = (req: PostmanRequestInfo) => askPlay(req.key, req.name, [req]);
    const playFolder = (key: string, label: string, items: PostmanRequestInfo[]) => askPlay(key, label, items);
    const playAll = () => askPlay(undefined, 'Seluruh collection', ed.requests);

    const saveEndpoint = async (req: PostmanRequestInfo) => {
        if (env.dirty && !(await env.save())) return;
        if (ed.isEdited(req)) await ed.saveRequest(req);
    };

    const renderDetail = (req: PostmanRequestInfo) => {
        const draft = ed.draftOf(req);
        return (
            <PostmanRequestCard
                key={req.key}
                request={req}
                method={draft.method}
                url={draft.url}
                fields={draft.fields}
                raw={draft.raw}
                headers={draft.headers}
                edited={ed.isEdited(req)}
                step={ed.stepOf(req)}
                busyAction={ed.busyAction}
                playing={isPlaying(req.key)}
                saving={ed.busyAction === `SAVE_${req.key}`}
                envLabel={envLabel}
                production={production}
                envDirty={env.dirty}
                resolvedUrl={draft.url.replace(VAR_RE, (whole, key: string) => effective(key) ?? whole)}
                usedVars={usedVarsOf(draft)}
                onMethod={(v) => ed.setMethod(req, v)}
                onUrl={(v) => ed.setUrl(req, v)}
                onVar={env.setValue}
                onRaw={(v) => ed.setRaw(req, v)}
                onPatchField={(i, patch) => ed.patchField(req, i, patch)}
                onAddField={(kind) => ed.addField(req, kind)}
                onRemoveField={(i) => ed.removeField(req, i)}
                onPatchHeader={(i, patch) => ed.patchHeader(req, i, patch)}
                onAddHeader={(header) => ed.addHeader(req, header)}
                onRemoveHeader={(i) => ed.removeHeader(req, i)}
                onUpload={(i, file) => ed.uploadFile(req, i, file)}
                onReset={() => ed.resetDraft(req)}
                onPlay={() => playRequest(req)}
                onSave={() => void saveEndpoint(req)}
            />
        );
    };

    return (
        <div className="min-h-dvh">
            <AppHeader config={config} tabs={tabsBar} />

            <main className="mx-auto max-w-[1600px] p-3 sm:p-4">
                <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
                    <aside className="min-w-0">
                        <PostmanSidebar
                            collections={ed.collections}
                            currentPath={ed.postmanPath}
                            onOpenCollection={ed.openPath}
                            extra={
                                <PostmanPathForm
                                    currentPath={ed.postmanPath}
                                    collections={[]}
                                    onOpen={ed.openPath}
                                    onImport={ed.importCollection}
                                />
                            }
                            header={
                                <PostmanToolbar
                                    total={ed.requests.length}
                                    editedCount={ed.editedCount}
                                    busyAction={ed.busyAction}
                                    includeSecrets={ed.includeSecrets}
                                    persistVars={ed.persistVars}
                                    onToggleSecrets={ed.setIncludeSecrets}
                                    onTogglePersist={ed.setPersistVars}
                                    onRun={playAll}
                                    onSave={ed.save}
                                    onReload={ed.reload}
                                    onExport={ed.exportFile}
                                />
                            }
                            requests={ed.requests}
                            folders={ed.folders}
                            loading={ed.loading}
                            loadError={ed.loadError}
                            selectedKey={selectedKey}
                            busy={busy}
                            isEdited={ed.isEdited}
                            stepOf={ed.stepOf}
                            isPlaying={isPlaying}
                            onSelect={(req) => select(req.key)}
                            onPlayRequest={(req) => {
                                select(req.key, false);
                                playRequest(req);
                            }}
                            onPlayFolder={playFolder}
                            onAddRequest={startAdd}
                            onAddFolder={startAddFolder}
                            onDeleteRequest={startRemove}
                        />
                    </aside>

                    <section className="min-w-0 space-y-4">
                        <PostmanEnvPanel
                            envName={env.envName}
                            onEnvChange={(name) => void env.switchEnv(name)}
                            vars={env.vars}
                            ready={env.ready}
                            dirty={env.dirty}
                            busy={env.busy}
                            message={env.message}
                            login={
                                <PostmanLoginPanel
                                    postmanPath={ed.postmanPath}
                                    envName={env.envName}
                                    requests={ed.requests}
                                    envKeys={envKeys}
                                    config={login.config}
                                    loaded={login.loaded}
                                    busy={login.busy}
                                    busyAccount={login.busyAccount}
                                    message={login.message}
                                    failed={login.failed}
                                    needs={login.needs}
                                    onLogin={(account) => void login.login(account)}
                                    onSaveConfig={login.saveConfig}
                                    onFetchSample={(draft, onBody) => void login.fetchSample(draft, onBody)}
                                    onSubmitNeeds={(values, secretKeys) => void login.submitNeeds(values, secretKeys)}
                                    onCancelNeeds={login.cancelNeeds}
                                />
                            }
                            onPatch={env.patch}
                            onAdd={env.add}
                            onRemove={env.remove}
                            onImport={env.importText}
                            onSave={() => void env.save()}
                        />

                        <div ref={detailRef} className="scroll-mt-4 md:scroll-mt-36">
                            {!ed.postmanPath ? (
                                <div className="card-surface rounded-2xl border border-line p-6 text-sm text-muted">
                                    Belum ada koleksi yang dibuka. Pilih collection di daftar kiri, atau impor lewat panel
                                    &quot;Impor atau path manual&quot;.
                                </div>
                            ) : addingFolderHere ? (
                                <PostmanAddFolder
                                    key={`${addingFolderHere.path}|${addingFolderHere.parentKey}`}
                                    parentLabel={addingFolderHere.label}
                                    onSubmit={submitAddFolder}
                                    onCancel={() => setAddingFolder(null)}
                                />
                            ) : addingHere ? (
                                <PostmanAddRequest
                                    key={`${addingHere.path}|${addingHere.folderKey}`}
                                    folderLabel={addingHere.label}
                                    onSubmit={submitAdd}
                                    onCancel={() => setAdding(null)}
                                />
                            ) : selected ? (
                                renderDetail(selected)
                            ) : (
                                <div className="card-surface rounded-2xl border border-line p-6 text-sm text-muted">
                                    Pilih endpoint di daftar kiri untuk melihat detail, mengubah method, URL, header, dan isian,
                                    lalu menjalankannya. Tombol &quot;Folder baru&quot; dan ikon folder di judul folder menambah
                                    folder, tombol plus menambah request, dan tombol tempat sampah di baris request
                                    menghapusnya.
                                </div>
                            )}
                        </div>

                        <PostmanResults summary={ed.summary} log={ed.log} />
                    </section>
                </div>
            </main>

            {removingHere && (
                <PostmanConfirmDelete
                    key={`${removingHere.path}|${removingHere.req.key}`}
                    name={removingHere.req.name}
                    method={removingHere.req.method}
                    folder={removingHere.req.folder}
                    hasDrafts={ed.editedCount > 0}
                    onConfirm={submitRemove}
                    onCancel={() => setRemoving(null)}
                />
            )}

            {playPendingHere && (
                <PostmanConfirmPlay
                    key={`${playPendingHere.path}|${playPendingHere.targetKey ?? 'ALL'}`}
                    label={playPendingHere.label}
                    count={playPendingHere.count}
                    production={playPendingHere.production}
                    dangerNames={playPendingHere.dangerNames}
                    onConfirm={confirmPendingPlay}
                    onCancel={() => setPlayPending(null)}
                />
            )}
        </div>
    );
}

export function PostmanView() {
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

    // key = tab aktif: pindah tab memuat ulang path, env, login, dan daftar koleksi project yang dipilih.
    return <PostmanWorkspace key={activeTabId} config={config} tabId={activeTabId} tabsBar={tabsBar} />;
}

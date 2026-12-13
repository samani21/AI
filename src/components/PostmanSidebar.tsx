'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { FolderPlus, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import type { PostmanFolderInfo, PostmanRequestInfo, PostmanStep } from '@/lib/types';
import { PostmanPlayButton } from './PostmanPlayButton';
import { Button } from './ui/Button';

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

const METHOD_COLOR: Record<string, string> = {
    GET: 'text-pass',
    POST: 'text-sun',
    PUT: 'text-pm',
    PATCH: 'text-pm',
    DELETE: 'text-fail',
};

/** "postman/auth-session.postman_collection.json" menjadi "auth-session". */
const collectionLabel = (path: string): string =>
    path
        .replace(/^postman\//, '')
        .replace(/\.postman_collection\.json$/, '')
        .replace(/\.json$/, '');

function ensureSection(sections: Map<string, Section>, name: string, key: string): Section {
    const id = `${key}|${name}`;
    let section = sections.get(id);
    if (!section) {
        section = { name, key, items: [], groups: [] };
        sections.set(id, section);
    }
    return section;
}

function ensureGroup(section: Section, label: string, key: string): Group {
    let group = section.groups.find((g) => g.key === key);
    if (!group) {
        group = { label, key, items: [] };
        section.groups.push(group);
    }
    return group;
}

/**
 * Folder level atas berisi sub-folder; yang paling akhir di collection (terbaru) tampil paling atas.
 * Folder yang masih kosong ikut dibuat dari daftar folder collection.
 */
function buildSections(requests: PostmanRequestInfo[], folders: PostmanFolderInfo[]): Section[] {
    const sections = new Map<string, Section>();

    for (const folder of folders) {
        const top = folder.path.split(' / ')[0] || '(tanpa folder)';
        const topKey = folder.key.split('/')[0] ?? '';
        const section = ensureSection(sections, top, topKey);
        ensureGroup(section, folder.path === top ? '' : folder.path.slice(top.length + 3), folder.key);
    }

    for (const req of requests) {
        const top = req.folder.split(' / ')[0] || '(tanpa folder)';
        const topKey = req.folderKey.split('/')[0] ?? '';
        const section = ensureSection(sections, top, topKey);
        section.items.push(req);
        const group = ensureGroup(section, req.folder === top ? '' : req.folder.slice(top.length + 3), req.folderKey);
        group.items.push(req);
    }

    const list = [...sections.values()].sort((a, b) => Number(b.key) - Number(a.key));
    for (const section of list) section.groups.reverse();
    return list;
}

interface RowProps {
    req: PostmanRequestInfo;
    selected: boolean;
    edited: boolean;
    step?: PostmanStep;
    playing: boolean;
    disabled: boolean;
    onSelect: () => void;
    onPlay: () => void;
    onDelete: () => void;
}

function Row({ req, selected, edited, step, playing, disabled, onSelect, onPlay, onDelete }: RowProps) {
    return (
        <div
            className={`flex items-center gap-1.5 border-b border-line px-2.5 py-2 last:border-b-0 sm:py-1.5 ${
                selected ? 'bg-sun/10' : 'hover:bg-raised/60'
            }`}
        >
            <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left text-xs sm:min-h-0"
                onClick={onSelect}
            >
                <span className={`w-12 shrink-0 text-center font-mono text-[10px] font-semibold ${METHOD_COLOR[req.method] ?? 'text-muted'}`}>
                    {req.method}
                </span>
                <span title={req.name} className="line-clamp-2 min-w-0 flex-1 break-words text-fg">
                    {req.name}
                </span>
                {step && (
                    <span className={`shrink-0 font-mono text-[10px] ${step.passed ? 'text-pass' : 'text-fail'}`}>
                        {step.status ?? 'ERR'}
                    </span>
                )}
                {edited && <span role="img" aria-label="diubah" className="size-1.5 shrink-0 rounded-full bg-sun" />}
            </button>
            <PostmanPlayButton label={`Jalankan ${req.name}`} loading={playing} disabled={disabled} onClick={onPlay} />
            <button
                type="button"
                aria-label={`Hapus request ${req.name}`}
                title={`Hapus request ${req.name}`}
                disabled={disabled}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-fail/10 hover:text-fail disabled:cursor-not-allowed disabled:opacity-40 sm:size-7"
                onClick={onDelete}
            >
                <Trash2 className="size-4" aria-hidden />
            </button>
        </div>
    );
}

interface AddButtonProps {
    label: string;
    disabled: boolean;
    icon?: ReactNode;
    onClick: () => void;
}

/** Tombol ikon di judul folder; berada di dalam summary, jadi klik tidak boleh membuka atau menutup folder. */
function AddButton({ label, disabled, icon, onClick }: AddButtonProps) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            disabled={disabled}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-sun disabled:cursor-not-allowed disabled:opacity-40 sm:size-7"
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClick();
            }}
        >
            {icon ?? <Plus className="size-4" aria-hidden />}
        </button>
    );
}

interface Props {
    /** Collection di repo BE; yang diklik langsung dibuka. */
    collections: string[];
    currentPath: string | null;
    onOpenCollection: (path: string) => void;
    /** Panel impor collection dan path manual (dilipat). */
    extra: ReactNode;
    /** Tombol aksi di atas daftar endpoint (Jalankan semua, Muat ulang, dst). */
    header: ReactNode;
    requests: PostmanRequestInfo[];
    /** Semua folder collection, termasuk yang kosong. */
    folders: PostmanFolderInfo[];
    loading: boolean;
    loadError?: string;
    selectedKey: string | null;
    busy: boolean;
    isEdited: (req: PostmanRequestInfo) => boolean;
    stepOf: (req: PostmanRequestInfo) => PostmanStep | undefined;
    isPlaying: (key: string) => boolean;
    onSelect: (req: PostmanRequestInfo) => void;
    onPlayRequest: (req: PostmanRequestInfo) => void;
    onPlayFolder: (key: string, label: string, items: PostmanRequestInfo[]) => void;
    /** Buka form request baru untuk folder ini (key folder dan nama untuk tampilan). */
    onAddRequest: (folderKey: string, label: string) => void;
    /** Buka form folder baru; parentKey kosong = akar collection. */
    onAddFolder: (parentKey: string, label: string) => void;
    /** Minta konfirmasi hapus untuk request ini. */
    onDeleteRequest: (req: PostmanRequestInfo) => void;
}

export function PostmanSidebar({
    collections,
    currentPath,
    onOpenCollection,
    extra,
    header,
    requests,
    folders,
    loading,
    loadError,
    selectedKey,
    busy,
    isEdited,
    stepOf,
    isPlaying,
    onSelect,
    onPlayRequest,
    onPlayFolder,
    onAddRequest,
    onAddFolder,
    onDeleteRequest,
}: Props) {
    const [query, setQuery] = useState('');
    const sections = useMemo(() => buildSections(requests, folders), [requests, folders]);
    const needle = query.trim().toLowerCase();
    const matches = (req: PostmanRequestInfo) =>
        needle === '' || `${req.method} ${req.name} ${req.url}`.toLowerCase().includes(needle);
    // Folder kosong tampil bila tidak sedang mencari; saat mencari hanya yang punya endpoint cocok.
    const visible = (items: PostmanRequestInfo[]) => needle === '' || items.some(matches);

    // Path yang dibuka manual (di luar daftar repo) tetap tampil supaya jelas mana yang aktif.
    const list = currentPath !== null && !collections.includes(currentPath) ? [currentPath, ...collections] : collections;

    const renderRows = (items: PostmanRequestInfo[]) =>
        items.filter(matches).map((req) => (
            <Row
                key={req.key}
                req={req}
                selected={req.key === selectedKey}
                edited={isEdited(req)}
                step={stepOf(req)}
                playing={isPlaying(req.key)}
                disabled={busy}
                onSelect={() => onSelect(req)}
                onPlay={() => onPlayRequest(req)}
                onDelete={() => onDeleteRequest(req)}
            />
        ));

    return (
        <div className="card-surface space-y-3 rounded-2xl border border-line p-3 sm:p-4">
            <div className="space-y-2">
                <div className="font-display text-sm font-semibold text-fg">Collection</div>
                {list.length === 0 ? (
                    <p className="text-xs text-muted">Belum ada collection di repo BE. Impor lewat panel di bawah.</p>
                ) : (
                    <ul className="space-y-1.5 sm:max-h-40 sm:overflow-y-auto">
                        {list.map((path) => {
                            const active = path === currentPath;
                            return (
                                <li key={path}>
                                    <button
                                        type="button"
                                        title={path}
                                        aria-current={active ? 'true' : undefined}
                                        disabled={busy}
                                        className={`min-h-10 w-full truncate rounded-xl border px-3 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:py-1.5 ${
                                            active
                                                ? 'border-sun/60 bg-sun/10 font-medium text-fg'
                                                : 'border-line text-muted hover:border-sun/40 hover:text-fg'
                                        }`}
                                        onClick={() => {
                                            if (!active) onOpenCollection(path);
                                        }}
                                    >
                                        {collectionLabel(path)}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                <details>
                    <summary className="flex min-h-9 cursor-pointer items-center text-xs text-muted hover:text-fg">
                        Impor atau path manual
                    </summary>
                    <div className="mt-2">{extra}</div>
                </details>
            </div>

            {currentPath === null ? (
                <p className="border-t border-line pt-3 text-xs text-muted">Pilih collection di atas untuk melihat endpoint-nya.</p>
            ) : (
                <div className="space-y-3 border-t border-line pt-3">
                    {header}

                    <Button
                        disabled={busy}
                        icon={<FolderPlus className="size-3.5" aria-hidden />}
                        onClick={() => onAddFolder('', 'akar collection')}
                    >
                        Folder baru
                    </Button>

                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                            aria-hidden
                        />
                        <input
                            value={query}
                            placeholder="cari endpoint"
                            aria-label="Cari endpoint"
                            spellCheck={false}
                            className="h-11 w-full rounded-xl border border-line bg-ink/60 pr-3 pl-9 text-xs text-fg placeholder:text-muted focus:border-sun focus:ring-4 focus:ring-sun/20 focus:outline-none sm:h-9"
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </div>

                    {loading && (
                        <div className="flex items-center gap-2 text-xs text-muted">
                            <Loader2 className="size-4 animate-spin text-sun" aria-hidden />
                            Memuat koleksi...
                        </div>
                    )}
                    {loadError && <p className="text-xs text-fail">{loadError}</p>}

                    <div className="min-h-40 space-y-2 lg:max-h-[70dvh] lg:overflow-y-auto">
                        {sections.map((section) => {
                            if (!visible(section.items)) return null;
                            const editedCount = section.items.filter((r) => isEdited(r)).length;
                            const containsSelected = selectedKey !== null && section.items.some((r) => r.key === selectedKey);
                            const flat = section.groups.length === 1 && section.groups[0]?.label === '';
                            return (
                                <details
                                    key={`${section.key}|${section.name}`}
                                    open={needle !== '' || containsSelected ? true : undefined}
                                    className="overflow-hidden rounded-xl border border-line bg-ink/40"
                                >
                                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-semibold hover:bg-raised/60">
                                        <span className="min-w-0 flex-1 break-words text-fg">{section.name}</span>
                                        <span className="shrink-0 text-[11px] text-muted">
                                            {section.items.length}
                                            {editedCount > 0 ? `, ${editedCount} diubah` : ''}
                                        </span>
                                        {section.key !== '' && (
                                            <AddButton
                                                label={`Tambah folder di ${section.name}`}
                                                disabled={busy}
                                                icon={<FolderPlus className="size-4" aria-hidden />}
                                                onClick={() => onAddFolder(section.key, section.name)}
                                            />
                                        )}
                                        {section.key !== '' && (
                                            <AddButton
                                                label={`Tambah request di ${section.name}`}
                                                disabled={busy}
                                                onClick={() => onAddRequest(section.key, section.name)}
                                            />
                                        )}
                                        {section.key !== '' && (
                                            <PostmanPlayButton
                                                label={`Jalankan folder ${section.name}`}
                                                loading={isPlaying(section.key)}
                                                disabled={busy || section.items.length === 0}
                                                title={`Jalankan semua request di ${section.name}`}
                                                onClick={() => onPlayFolder(section.key, `folder ${section.name}`, section.items)}
                                            />
                                        )}
                                    </summary>

                                    <div className="border-t border-line">
                                        {flat ? (
                                            section.items.length === 0 ? (
                                                <p className="px-3 py-2 text-[11px] text-muted">
                                                    Folder kosong. Tambah request lewat tombol plus.
                                                </p>
                                            ) : (
                                                renderRows(section.items)
                                            )
                                        ) : (
                                            section.groups.map((group) => {
                                                if (!visible(group.items)) return null;
                                                if (group.label === '') {
                                                    if (group.items.length === 0) return null;
                                                    return <div key={group.key || 'root'}>{renderRows(group.items)}</div>;
                                                }
                                                return (
                                                    <details
                                                        key={group.key}
                                                        open={
                                                            needle !== '' || group.items.some((r) => r.key === selectedKey)
                                                                ? true
                                                                : undefined
                                                        }
                                                        className="border-b border-line last:border-b-0"
                                                    >
                                                        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 bg-panel px-3 py-1.5 text-xs font-semibold hover:bg-raised/60">
                                                            <span className="min-w-0 flex-1 break-words text-fg">{group.label}</span>
                                                            <span className="shrink-0 text-[11px] text-muted">
                                                                {group.items.length}
                                                            </span>
                                                            <AddButton
                                                                label={`Tambah folder di ${group.label}`}
                                                                disabled={busy}
                                                                icon={<FolderPlus className="size-4" aria-hidden />}
                                                                onClick={() =>
                                                                    onAddFolder(group.key, `${section.name} / ${group.label}`)
                                                                }
                                                            />
                                                            <AddButton
                                                                label={`Tambah request di ${group.label}`}
                                                                disabled={busy}
                                                                onClick={() =>
                                                                    onAddRequest(group.key, `${section.name} / ${group.label}`)
                                                                }
                                                            />
                                                            <PostmanPlayButton
                                                                label={`Jalankan folder ${group.label}`}
                                                                loading={isPlaying(group.key)}
                                                                disabled={busy || group.items.length === 0}
                                                                title={`Jalankan semua request di ${group.label}`}
                                                                onClick={() =>
                                                                    onPlayFolder(group.key, `folder ${group.label}`, group.items)
                                                                }
                                                            />
                                                        </summary>
                                                        <div className="border-t border-line">
                                                            {group.items.length === 0 ? (
                                                                <p className="px-3 py-2 text-[11px] text-muted">
                                                                    Folder kosong. Tambah request lewat tombol plus.
                                                                </p>
                                                            ) : (
                                                                renderRows(group.items)
                                                            )}
                                                        </div>
                                                    </details>
                                                );
                                            })
                                        )}
                                    </div>
                                </details>
                            );
                        })}
                        {!loading && requests.length > 0 && needle !== '' && !requests.some(matches) && (
                            <p className="text-xs text-muted">Tidak ada endpoint yang cocok.</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen, KeyRound, Loader2 } from 'lucide-react';
import { TextInput } from '@/components/ui/Field';
import type { EditorNode } from '@/lib/editorTypes';

const MAX_MATCHES = 200;
const ENV_NAME = /^\.env(?:\..+)?$/i;
const ROW =
    'flex min-h-10 w-full min-w-0 items-center gap-1.5 rounded-lg pr-2 text-left font-mono text-[13px] transition-colors lg:min-h-8 lg:text-xs';

interface Props {
    nodes: EditorNode[];
    activePath: string;
    openingPath: string;
    onOpen: (path: string) => void;
}

function collectFiles(nodes: EditorNode[], out: EditorNode[] = []): EditorNode[] {
    for (const node of nodes) {
        if (node.kind === 'file') out.push(node);
        else if (node.children) collectFiles(node.children, out);
    }
    return out;
}

function FileIcon({ name, opening }: { name: string; opening: boolean }) {
    if (opening) return <Loader2 className="size-3.5 shrink-0 animate-spin text-sun" aria-hidden />;
    if (ENV_NAME.test(name)) return <KeyRound className="size-3.5 shrink-0 text-sun" aria-hidden />;
    return <FileText className="size-3.5 shrink-0 text-muted" aria-hidden />;
}

export function EditorTree({ nodes, activePath, openingPath, onOpen }: Props) {
    const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
    const [query, setQuery] = useState('');
    const files = useMemo(() => collectFiles(nodes), [nodes]);
    const q = query.trim().toLowerCase();
    const matches = q ? files.filter((f) => f.path.toLowerCase().includes(q)) : [];

    const toggle = (p: string) =>
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(p)) next.delete(p);
            else next.add(p);
            return next;
        });

    const fileRow = (node: EditorNode, depth: number, label: string): ReactNode => {
        const active = node.path === activePath;
        return (
            <li key={node.path}>
                <button
                    type="button"
                    title={node.path}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => onOpen(node.path)}
                    style={{ paddingLeft: `${depth * 12 + 8}px` }}
                    className={`${ROW} ${active ? 'bg-sun/15 text-fg' : 'text-muted hover:bg-raised hover:text-fg'}`}
                >
                    <span className="size-3.5 shrink-0" aria-hidden />
                    <FileIcon name={node.name} opening={openingPath === node.path} />
                    <span className="min-w-0 truncate">{label}</span>
                </button>
            </li>
        );
    };

    const renderNodes = (list: EditorNode[], depth: number): ReactNode =>
        list.map((node) => {
            if (node.kind === 'file') return fileRow(node, depth, node.name);
            const open = expanded.has(node.path);
            return (
                <li key={node.path}>
                    <button
                        type="button"
                        title={node.path}
                        aria-expanded={open}
                        onClick={() => toggle(node.path)}
                        style={{ paddingLeft: `${depth * 12 + 8}px` }}
                        className={`${ROW} text-fg hover:bg-raised`}
                    >
                        {open ? (
                            <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden />
                        ) : (
                            <ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden />
                        )}
                        {open ? (
                            <FolderOpen className="size-3.5 shrink-0 text-sun" aria-hidden />
                        ) : (
                            <Folder className="size-3.5 shrink-0 text-muted" aria-hidden />
                        )}
                        <span className="min-w-0 truncate">{node.name}</span>
                    </button>
                    {open && node.children && node.children.length > 0 && <ul>{renderNodes(node.children, depth + 1)}</ul>}
                </li>
            );
        });

    return (
        <div className="min-w-0 space-y-3">
            <TextInput
                id="editor-filter"
                aria-label="Cari berkas"
                placeholder="Cari berkas..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />
            <div className="min-w-0 lg:max-h-[calc(100dvh-24rem)] lg:overflow-auto">
                {q ? (
                    matches.length === 0 ? (
                        <p className="text-sm text-muted">Tidak ada berkas yang cocok.</p>
                    ) : (
                        <>
                            <ul>{matches.slice(0, MAX_MATCHES).map((n) => fileRow(n, 0, n.path))}</ul>
                            {matches.length > MAX_MATCHES && (
                                <p className="mt-2 text-xs text-muted">
                                    Menampilkan {MAX_MATCHES} dari {matches.length}. Perjelas pencarian.
                                </p>
                            )}
                        </>
                    )
                ) : nodes.length === 0 ? (
                    <p className="text-sm text-muted">Folder repo kosong.</p>
                ) : (
                    <ul>{renderNodes(nodes, 0)}</ul>
                )}
            </div>
        </div>
    );
}

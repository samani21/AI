'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ClipboardPaste, Plus, Save, Trash2 } from 'lucide-react';
import type { PostmanEnvName, PostmanEnvVar } from '@/lib/types';
import { Button } from './ui/Button';

const INPUT =
    'w-full rounded-md border border-line bg-ink px-2 py-1 font-mono text-xs text-fg placeholder:text-muted focus:border-sun/60 focus:outline-none';

const ENV_TABS: { name: PostmanEnvName; label: string }[] = [
    { name: 'local', label: 'Local' },
    { name: 'production', label: 'Production' },
];

interface Props {
    envName: PostmanEnvName;
    onEnvChange: (name: PostmanEnvName) => void;
    vars: PostmanEnvVar[];
    ready: boolean;
    dirty: boolean;
    busy: boolean;
    message: string;
    /** Bagian login (tombol Login dan pengaturannya), ditaruh di bawah pilihan env. */
    login?: ReactNode;
    onPatch: (index: number, change: Partial<PostmanEnvVar>) => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onImport: (text: string) => string | null;
    onSave: () => void;
}

export function PostmanEnvPanel({
    envName,
    onEnvChange,
    vars,
    ready,
    dirty,
    busy,
    message,
    login,
    onPatch,
    onAdd,
    onRemove,
    onImport,
    onSave,
}: Props) {
    const [filter, setFilter] = useState('');
    const [showImport, setShowImport] = useState(false);
    const [importText, setImportText] = useState('');
    const [importError, setImportError] = useState('');
    const firstKeyRef = useRef<HTMLInputElement>(null);
    const focusNewRef = useRef(false);
    const production = envName === 'production';

    // Setelah variabel baru ditambahkan (di baris pertama), langsung fokus ke kolom namanya.
    useEffect(() => {
        if (focusNewRef.current) {
            focusNewRef.current = false;
            firstKeyRef.current?.focus();
        }
    }, [vars.length]);

    const needle = filter.trim().toLowerCase();
    const rows = vars
        .map((v, index) => ({ v, index }))
        .filter(({ v }) => needle === '' || v.key.toLowerCase().includes(needle));

    const handleAdd = () => {
        setFilter('');
        focusNewRef.current = true;
        onAdd();
    };

    const handleImport = () => {
        const error = onImport(importText);
        setImportError(error ?? '');
        if (!error) {
            setImportText('');
            setShowImport(false);
        }
    };

    return (
        <section className={`overflow-hidden rounded-lg border bg-panel ${production ? 'border-fail/60' : 'border-line'}`}>
            <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span className="text-xs font-semibold text-fg">Env</span>
                <div role="tablist" aria-label="Pilih env" className="flex gap-1 rounded-lg border border-line bg-ink p-0.5">
                    {ENV_TABS.map((tab) => {
                        const active = tab.name === envName;
                        const tone = active
                            ? tab.name === 'production'
                                ? 'bg-fail/20 text-fail'
                                : 'bg-raised text-fg'
                            : 'text-muted hover:text-fg';
                        return (
                            <button
                                key={tab.name}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                disabled={busy}
                                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${tone}`}
                                onClick={() => onEnvChange(tab.name)}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
                {production && <span className="rounded border border-fail/60 px-1.5 text-[10px] text-fail">server production</span>}
                {dirty && <span className="rounded border border-sun/60 px-1.5 text-[10px] text-sun">belum disimpan</span>}
                <div className="ml-auto">
                    <Button
                        disabled={busy || !dirty}
                        loading={busy}
                        icon={<Save className="size-3.5" aria-hidden />}
                        onClick={onSave}
                    >
                        Simpan env
                    </Button>
                </div>
            </div>

            {login && <div className="border-t border-line px-3 py-3">{login}</div>}

            <details className="border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-semibold hover:bg-raised/50">
                    <span className="text-fg">Variabel env</span>
                    <span className="text-muted">{vars.length} variabel</span>
                </summary>

                <div className="space-y-3 border-t border-line bg-ink px-3 py-3">
                    <p className="text-xs text-muted">
                        {production
                            ? 'Production tidak memakai nilai bawaan Pengaturan: isi semua variabel yang dibutuhkan di sini.'
                            : 'Nilai bawaan (baseUrl, frontendUrl, token, tokenAdmin) diambil dari Pengaturan, lalu ditimpa variabel di sini yang aktif dan tidak kosong.'}{' '}
                        Variabel baru ditaruh di paling atas. Env disimpan otomatis sebelum Play dan Login.
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            className={`${INPUT} max-w-56`}
                            value={filter}
                            placeholder="cari variabel"
                            aria-label="Cari variabel"
                            onChange={(e) => setFilter(e.target.value)}
                        />
                        <Button icon={<Plus className="size-3.5" aria-hidden />} onClick={handleAdd}>
                            Tambah
                        </Button>
                        <Button icon={<ClipboardPaste className="size-3.5" aria-hidden />} onClick={() => setShowImport((s) => !s)}>
                            Impor dari Postman
                        </Button>
                    </div>

                    {showImport && (
                        <div className="space-y-2">
                            <textarea
                                className={`${INPUT} min-h-32`}
                                value={importText}
                                spellCheck={false}
                                placeholder="Tempel hasil salinan variabel dari Postman (JSON)"
                                aria-label="JSON env Postman"
                                onChange={(e) => setImportText(e.target.value)}
                            />
                            {importError && <p className="text-xs text-fail">{importError}</p>}
                            <Button disabled={importText.trim() === ''} onClick={handleImport}>
                                Baca variabel
                            </Button>
                        </div>
                    )}

                    {message && (
                        <p className="text-xs text-muted" aria-live="polite">
                            {message}
                        </p>
                    )}

                    {!ready ? (
                        <p className="text-xs text-muted">Memuat env...</p>
                    ) : rows.length === 0 ? (
                        <p className="text-xs text-muted">Belum ada variabel.</p>
                    ) : (
                        <ul className="max-h-96 space-y-2 overflow-y-auto">
                            {rows.map(({ v, index }, pos) => (
                                <li key={index} className="grid grid-cols-[auto_1fr_2fr_auto_auto] items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={v.enabled}
                                        aria-label={`Aktifkan variabel ${v.key || index + 1}`}
                                        onChange={(e) => onPatch(index, { enabled: e.target.checked })}
                                    />
                                    <input
                                        ref={pos === 0 ? firstKeyRef : undefined}
                                        className={INPUT}
                                        value={v.key}
                                        placeholder="nama"
                                        aria-label="Nama variabel"
                                        onChange={(e) => onPatch(index, { key: e.target.value })}
                                    />
                                    <input
                                        className={INPUT}
                                        type={v.secret ? 'password' : 'text'}
                                        value={v.value}
                                        placeholder="nilai"
                                        autoComplete="off"
                                        aria-label={`Nilai ${v.key || 'variabel'}`}
                                        onChange={(e) => onPatch(index, { value: e.target.value })}
                                    />
                                    <label className="flex items-center gap-1 text-[11px] text-muted">
                                        <input
                                            type="checkbox"
                                            checked={v.secret}
                                            onChange={(e) => onPatch(index, { secret: e.target.checked })}
                                        />
                                        rahasia
                                    </label>
                                    <button
                                        type="button"
                                        aria-label="Hapus variabel"
                                        className="rounded p-1 text-muted hover:text-fail"
                                        onClick={() => onRemove(index)}
                                    >
                                        <Trash2 className="size-3.5" aria-hidden />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </details>
        </section>
    );
}

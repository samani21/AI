'use client';

import { useState } from 'react';
import { FolderOpen, Upload } from 'lucide-react';
import { Button } from './ui/Button';

const DEFAULT_PATH = 'postman/Media Pixel.postman_collection.json';
const INPUT =
    'mt-1 w-full rounded-md border border-line bg-ink px-2 py-1.5 font-mono text-xs text-fg placeholder:text-muted focus:border-sun/60 focus:outline-none';

interface Props {
    currentPath: string | null;
    collections: string[];
    /** Buka collection di tab project aktif (path disimpan per tab). */
    onOpen: (path: string) => void;
    onImport: (text: string, fileName: string, overwrite: boolean) => Promise<string | null>;
}

export function PostmanPathForm({ currentPath, collections, onOpen, onImport }: Props) {
    const [text, setText] = useState('');
    const [fileName, setFileName] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [pickKey, setPickKey] = useState(0);
    // true = tulis sebagai berkas sendiri (tidak digabung, timpa bila nama sama).
    const [overwrite, setOverwrite] = useState(false);
    const [error, setError] = useState('');
    const [importing, setImporting] = useState(false);

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get('path') ?? '').trim();
        if (value) onOpen(value);
    };

    const handleImport = async () => {
        setImporting(true);
        setError('');
        try {
            const source = file ? await file.text() : text;
            const name = file ? file.name : fileName;
            const message = await onImport(source, name, overwrite);
            if (message) {
                setError(message);
            } else {
                setText('');
                setFileName('');
                setFile(null);
                setPickKey((n) => n + 1);
            }
        } finally {
            setImporting(false);
        }
    };

    const canImport = file !== null || text.trim() !== '';

    return (
        <div className="space-y-3 rounded-lg border border-line bg-panel p-4">
            <form key={currentPath ?? ''} onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
                {collections.length > 0 && (
                    <label className="min-w-56 text-xs text-muted">
                        Collection di repo BE
                        <select
                            className={INPUT}
                            value={currentPath !== null && collections.includes(currentPath) ? currentPath : ''}
                            onChange={(e) => {
                                if (e.target.value) onOpen(e.target.value);
                            }}
                        >
                            <option value="">(pilih collection)</option>
                            {collections.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
                <label className="min-w-64 flex-1 text-xs text-muted">
                    Path koleksi di repo BE
                    <input name="path" defaultValue={currentPath ?? DEFAULT_PATH} spellCheck={false} className={INPUT} />
                </label>
                <Button type="submit" icon={<FolderOpen className="size-3.5" aria-hidden />}>
                    Buka
                </Button>
            </form>

            <details>
                <summary className="cursor-pointer text-xs font-semibold text-fg">Impor collection ke repo BE</summary>
                <div className="mt-3 space-y-3">
                    <p className="text-xs text-muted">
                        Pilih file .json hasil ekspor Postman, atau tempel isinya. Bawaannya digabung ke collection yang sudah
                        ada di folder postman/ (request bernama dan bermetode sama diperbarui, yang baru ditambah, folder
                        dinomori). Bila belum ada collection, dibuat berkas baru. Hasilnya langsung dibuka.
                    </p>
                    <div className="flex flex-wrap items-end gap-3">
                        <label className="text-xs text-muted">
                            File
                            <input
                                key={pickKey}
                                type="file"
                                accept=".json,application/json"
                                className="mt-1 block text-xs text-muted"
                                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            />
                        </label>
                        {!file && (
                            <label className="min-w-56 flex-1 text-xs text-muted">
                                Nama file (bila ditempel)
                                <input
                                    className={INPUT}
                                    value={fileName}
                                    placeholder="mis. Media Pixel"
                                    onChange={(e) => setFileName(e.target.value)}
                                />
                            </label>
                        )}
                    </div>
                    {!file && (
                        <textarea
                            className={`${INPUT} min-h-32`}
                            value={text}
                            spellCheck={false}
                            placeholder="Atau tempel JSON collection di sini"
                            aria-label="JSON collection"
                            onChange={(e) => setText(e.target.value)}
                        />
                    )}
                    {error && <p className="text-xs text-fail">{error}</p>}
                    <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-1.5 text-xs text-muted">
                            <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
                            Tulis sebagai berkas sendiri (tidak digabung, timpa bila nama sama)
                        </label>
                        <Button
                            disabled={!canImport || importing}
                            loading={importing}
                            icon={<Upload className="size-3.5" aria-hidden />}
                            onClick={handleImport}
                        >
                            Impor dan buka
                        </Button>
                    </div>
                </div>
            </details>
        </div>
    );
}

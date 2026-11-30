'use client';

import { useState } from 'react';
import { FolderSearch, Trash2, Wand2 } from 'lucide-react';
import { postJson } from '@/lib/client';
import { AUDIT_RULES } from '@/lib/auditRules';
import { errorMessage } from '@/lib/errorMessage';
import { REPO_ROLES, ROLE_BADGE, slugify, uniqueId } from '@/lib/repoDefaults';
import type { RepoConfig, RepoScan, ScanRepoResponse } from '@/lib/types';
import { Field, TextArea, TextInput } from './ui/Field';
import { Button } from './ui/Button';

const hasLines = (list: string[]) => list.some((x) => x.trim());
const toLines = (value: string) => value.split('\n');

function applySuggestion(repo: RepoConfig, scan: RepoScan, overwrite: boolean, takenIds: string[]): RepoConfig {
    const name = repo.name.trim() ? repo.name : scan.suggestedName;
    const autoId = !repo.id || repo.id === slugify(repo.name) || repo.id === uniqueId(repo.name, takenIds);
    return {
        ...repo,
        name,
        id: autoId ? uniqueId(name, takenIds) : repo.id,
        role: overwrite || repo.role === 'other' ? scan.suggestedRole : repo.role,
        prefixes: overwrite || !hasLines(repo.prefixes) ? scan.suggestedPrefixes : repo.prefixes,
        checkCommands: overwrite || !hasLines(repo.checkCommands) ? scan.suggestedCommands : repo.checkCommands,
    };
}

interface Props {
    repo: RepoConfig;
    /** Id repo lain (untuk cek duplikat dan membuat id unik). */
    takenIds: string[];
    idPrefix: string;
    onChange: (next: RepoConfig) => void;
    onRemove?: () => void;
}

export function RepoEditor({ repo, takenIds, idPrefix, onChange, onRemove }: Props) {
    const [scan, setScan] = useState<RepoScan | null>(null);
    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState('');
    const fid = (name: string) => `${idPrefix}-${name}`;
    const duplicate = takenIds.includes(repo.id);

    const runScan = async () => {
        setScanning(true);
        setScanError('');
        try {
            const res = await postJson<ScanRepoResponse>('/api/scan-repo', { path: repo.path });
            if (!res.success || !res.scan) {
                setScan(null);
                setScanError(res.message ?? 'Gagal memindai folder.');
                return;
            }
            setScan(res.scan);
            onChange(applySuggestion(repo, res.scan, false, takenIds));
        } catch (err) {
            setScanError(errorMessage(err, 'Gagal memindai folder.'));
        } finally {
            setScanning(false);
        }
    };

    const setName = (name: string) => {
        const autoId = !repo.id || repo.id === slugify(repo.name) || repo.id === uniqueId(repo.name, takenIds);
        onChange({ ...repo, name, id: autoId ? uniqueId(name || 'repo', takenIds) : repo.id });
    };

    const toggleRule = (id: string) =>
        onChange({
            ...repo,
            auditRules: repo.auditRules.includes(id) ? repo.auditRules.filter((r) => r !== id) : [...repo.auditRules, id],
        });

    return (
        <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
                <Field label="Nama repo" htmlFor={fid('name')}>
                    <TextInput
                        id={fid('name')}
                        value={repo.name}
                        placeholder="mis. API Toko"
                        onChange={(e) => setName(e.target.value)}
                    />
                </Field>
                <Field label="Tag" htmlFor={fid('id')}>
                    <TextInput
                        id={fid('id')}
                        value={repo.id}
                        className="font-mono text-xs"
                        onChange={(e) => onChange({ ...repo, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                    />
                </Field>
            </div>
            <p className={`-mt-2 text-xs ${duplicate ? 'text-fail' : 'text-muted'}`}>
                {duplicate
                    ? 'Tag ini sudah dipakai repo lain. Ganti supaya unik.'
                    : `Tag dipakai di jawaban Claude, mis. “### ${repo.id || 'tag'} src/folder/file.ts”.`}
            </p>

            <Field label="Folder repo" htmlFor={fid('path')} hint="Path absolut di komputer ini.">
                <div className="flex gap-2">
                    <TextInput
                        id={fid('path')}
                        value={repo.path}
                        placeholder="D:\Project\nama-project\repo"
                        className="font-mono text-xs"
                        onChange={(e) => onChange({ ...repo, path: e.target.value })}
                    />
                    <Button
                        size="md"
                        loading={scanning}
                        disabled={!repo.path.trim()}
                        icon={<FolderSearch className="size-4" aria-hidden />}
                        onClick={runScan}
                    >
                        Pindai
                    </Button>
                </div>
            </Field>

            {scanError && <p className="text-xs text-fail">{scanError}</p>}
            {scan && (
                <div className="rounded-lg border border-line bg-ink/60 p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-fg">Struktur terdeteksi</p>
                        <Button
                            variant="ghost"
                            icon={<Wand2 className="size-3.5" aria-hidden />}
                            onClick={() => onChange(applySuggestion(repo, scan, true, takenIds))}
                        >
                            Terapkan semua saran
                        </Button>
                    </div>
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                        {scan.entries.map((e) => (
                            <span key={e} className="rounded-md border border-line bg-panel px-1.5 py-0.5 font-mono text-[11px] text-muted">
                                {e}
                            </span>
                        ))}
                    </div>
                    {scan.srcEntries.length > 0 && (
                        <p className="mt-2 text-xs text-muted">
                            Di dalam <span className="font-mono text-fg">src/</span>:{' '}
                            <span className="font-mono">{scan.srcEntries.join('  ')}</span>
                        </p>
                    )}
                </div>
            )}

            <Field label="Peran" htmlFor={fid('role')}>
                <div id={fid('role')} role="group" aria-label="Peran repo" className="inline-flex rounded-lg border border-line bg-ink/70 p-0.5 text-xs">
                    {REPO_ROLES.map((r) => (
                        <button
                            key={r.value}
                            type="button"
                            aria-pressed={repo.role === r.value}
                            onClick={() => onChange({ ...repo, role: r.value })}
                            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${repo.role === r.value ? ROLE_BADGE[r.value] : 'text-muted hover:text-fg'
                                }`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </Field>

            <Field
                label="Prefix path"
                htmlFor={fid('prefixes')}
                hint="Satu per baris. Berakhir “/” = folder (src/routes/), tanpa “/” = file persis (src/server.ts). Dipakai mengenali target file tanpa tag."
            >
                <TextArea
                    id={fid('prefixes')}
                    rows={4}
                    value={repo.prefixes.join('\n')}
                    placeholder={'src/routes/\nsrc/services/\nsrc/server.ts'}
                    onChange={(e) => onChange({ ...repo, prefixes: toLines(e.target.value) })}
                />
            </Field>

            <Field
                label="Perintah cek kode"
                htmlFor={fid('commands')}
                hint="Satu per baris, dijalankan berurutan. Hanya npm/pnpm/yarn/bun/npx dengan argumen sederhana."
            >
                <TextArea
                    id={fid('commands')}
                    rows={2}
                    value={repo.checkCommands.join('\n')}
                    placeholder={'npm run typecheck\nnpm run lint'}
                    onChange={(e) => onChange({ ...repo, checkCommands: toLines(e.target.value) })}
                />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    label="URL dev / halaman uji"
                    htmlFor={fid('url')}
                    hint={repo.role === 'backend' ? 'URL API (variabel baseUrl Newman).' : 'Halaman yang dibuka Chrome saat uji.'}
                >
                    <TextInput
                        id={fid('url')}
                        value={repo.devUrl}
                        placeholder="http://localhost:3000"
                        className="font-mono text-xs"
                        onChange={(e) => onChange({ ...repo, devUrl: e.target.value })}
                    />
                </Field>
                <Field label="File catatan uji" htmlFor={fid('log')} hint="Kosongkan bila tidak ingin dicatat.">
                    <TextInput
                        id={fid('log')}
                        value={repo.testLogFile}
                        placeholder="PENGUJIAN.md"
                        className="font-mono text-xs"
                        onChange={(e) => onChange({ ...repo, testLogFile: e.target.value })}
                    />
                </Field>
            </div>

            <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-fg">Audit kode (opsional)</legend>
                <ul className="space-y-1.5">
                    {AUDIT_RULES.map((rule) => (
                        <li key={rule.id}>
                            <label className="flex cursor-pointer items-start gap-2 text-xs text-muted">
                                <input
                                    type="checkbox"
                                    checked={repo.auditRules.includes(rule.id)}
                                    onChange={() => toggleRule(rule.id)}
                                    className="mt-0.5 accent-[var(--color-sun)]"
                                />
                                <span>
                                    {rule.label}
                                    {rule.group === 'gaya' && <span className="ml-1 text-pm">(gaya Media Pixel)</span>}
                                </span>
                            </label>
                        </li>
                    ))}
                </ul>
            </fieldset>

            {onRemove && (
                <div className="flex justify-end border-t border-line pt-3">
                    <Button variant="danger" icon={<Trash2 className="size-3.5" aria-hidden />} onClick={onRemove}>
                        Hapus repo ini
                    </Button>
                </div>
            )}
        </div>
    );
}
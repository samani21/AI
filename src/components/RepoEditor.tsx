'use client';

import { useState } from 'react';
import { FileText, FolderSearch, Trash2, Wand2 } from 'lucide-react';
import { postJson } from '@/lib/client';
import { AUDIT_RULES } from '@/lib/auditRules';
import { errorMessage } from '@/lib/errorMessage';
import { COMMAND_PRESETS, REPO_ROLES, REPO_STACKS, ROLE_BADGE, slugify, uniqueId } from '@/lib/repoDefaults';
import type { RepoConfig, RepoScan, ScanRepoResponse } from '@/lib/types';
import { useRepoPrompt } from '@/hooks/useRepoPrompt';
import { Field, TextArea, TextInput } from './ui/Field';
import { Button } from './ui/Button';

const hasLines = (list: string[]) => list.some((x) => x.trim());
const toLines = (value: string) => value.split('\n');
const AUDIT_GROUP_NOTE: Record<string, string> = { gaya: '(gaya Media Pixel)', php: '(PHP/Laravel)' };

function applySuggestion(repo: RepoConfig, scan: RepoScan, overwrite: boolean, takenIds: string[]): RepoConfig {
    const name = repo.name.trim() ? repo.name : scan.suggestedName;
    const autoId = !repo.id || repo.id === slugify(repo.name) || repo.id === uniqueId(repo.name, takenIds);
    return {
        ...repo,
        name,
        id: autoId ? uniqueId(name, takenIds) : repo.id,
        // Bila yang diketik file atau subfolder, path diganti akar repo dan file dicatat sebagai file fokus.
        path: scan.repoRoot,
        focusFile: scan.focusFile || repo.focusFile,
        role: overwrite || repo.role === 'other' ? scan.suggestedRole : repo.role,
        stack: overwrite || repo.stack === 'other' ? scan.stack : repo.stack,
        prefixes: overwrite || !hasLines(repo.prefixes) ? scan.suggestedPrefixes : repo.prefixes,
        checkCommands: overwrite || !hasLines(repo.checkCommands) ? scan.suggestedCommands : repo.checkCommands,
        auditRules:
            repo.auditRules.length === 0 || (overwrite && scan.suggestedAuditRules.length > 0)
                ? scan.suggestedAuditRules
                : repo.auditRules,
    };
}

interface Props {
    repo: RepoConfig;
    /** Id repo lain (untuk cek duplikat dan membuat id unik). */
    takenIds: string[];
    idPrefix: string;
    onChange: (next: RepoConfig) => void;
    onRemove?: () => void;
    /** Tampilkan tombol buat prompt repo (hanya di Pengaturan, karena memakai config tersimpan). */
    promptActions?: boolean;
}

export function RepoEditor({ repo, takenIds, idPrefix, onChange, onRemove, promptActions }: Props) {
    const [scan, setScan] = useState<RepoScan | null>(null);
    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState('');
    const prompt = useRepoPrompt();
    const fid = (name: string) => `${idPrefix}-${name}`;
    const duplicate = takenIds.includes(repo.id);
    const presets = COMMAND_PRESETS[repo.stack].filter((c) => !repo.checkCommands.map((x) => x.trim()).includes(c));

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

    const addCommand = (cmd: string) =>
        onChange({ ...repo, checkCommands: [...repo.checkCommands.filter((c) => c.trim()), cmd] });

    const segmented = 'inline-flex rounded-lg border border-line bg-ink/70 p-0.5 text-xs';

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

            <Field
                label="Folder repo (boleh sampai file)"
                htmlFor={fid('path')}
                hint="Path absolut. Boleh berupa folder repo, subfolder, atau file, mis. D:\Project\Toko\be\app\Http\Controllers\AuthController.php. Bot mencari akar repo (artisan, composer.json, package.json, atau .git) di atasnya."
            >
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
                    <p className="mb-2 text-xs text-muted">
                        Akar repo: <span className="font-mono text-fg">{scan.repoRoot}</span>
                        {scan.focusFile && (
                            <>
                                {' '}
                                | File fokus: <span className="font-mono text-fg">{scan.focusFile}</span>
                            </>
                        )}
                    </p>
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

            <Field
                label="File fokus (opsional)"
                htmlFor={fid('focus')}
                hint="Relatif terhadap akar repo, mis. app/Http/Controllers/AuthController.php. Ikut ditandai di prompt repo."
            >
                <TextInput
                    id={fid('focus')}
                    value={repo.focusFile}
                    placeholder="app/Http/Controllers/AuthController.php"
                    className="font-mono text-xs"
                    onChange={(e) => onChange({ ...repo, focusFile: e.target.value.trim().replace(/\\/g, '/') })}
                />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Peran" htmlFor={fid('role')}>
                    <div id={fid('role')} role="group" aria-label="Peran repo" className={segmented}>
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
                <Field label="Stack" htmlFor={fid('stack')} hint="Menentukan saran perintah cek, audit, dan isi prompt repo.">
                    <div id={fid('stack')} role="group" aria-label="Stack repo" className={`${segmented} flex-wrap`}>
                        {REPO_STACKS.map((s) => (
                            <button
                                key={s.value}
                                type="button"
                                aria-pressed={repo.stack === s.value}
                                onClick={() => onChange({ ...repo, stack: s.value })}
                                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${repo.stack === s.value ? 'bg-sun/15 text-sun' : 'text-muted hover:text-fg'
                                    }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                </Field>
            </div>

            <Field
                label="Prefix path"
                htmlFor={fid('prefixes')}
                hint="Satu per baris. Berakhir “/” = folder (app/Http/), tanpa “/” = file persis (composer.json). Dipakai mengenali target file tanpa tag."
            >
                <TextArea
                    id={fid('prefixes')}
                    rows={4}
                    value={repo.prefixes.join('\n')}
                    placeholder={'app/\nroutes/\ndatabase/'}
                    onChange={(e) => onChange({ ...repo, prefixes: toLines(e.target.value) })}
                />
            </Field>

            <Field
                label="Perintah cek kode"
                htmlFor={fid('commands')}
                hint="Satu per baris (maks 6), dijalankan berurutan. Node: npm/pnpm/yarn/bun/npx. PHP: php artisan, php vendor/bin/<alat>, php -l, composer. Perintah yang menghapus data (migrate:fresh, db:wipe, dll.) ditolak."
            >
                <TextArea
                    id={fid('commands')}
                    rows={3}
                    value={repo.checkCommands.join('\n')}
                    placeholder={'php artisan test\nphp vendor/bin/pint --test'}
                    onChange={(e) => onChange({ ...repo, checkCommands: toLines(e.target.value) })}
                />
            </Field>
            {presets.length > 0 && (
                <div className="-mt-2 flex flex-wrap gap-1.5" aria-label="Saran perintah cek">
                    {presets.map((cmd) => (
                        <button
                            key={cmd}
                            type="button"
                            onClick={() => addCommand(cmd)}
                            className="rounded-md border border-line bg-panel px-1.5 py-0.5 font-mono text-xs text-muted hover:text-fg"
                        >
                            + {cmd}
                        </button>
                    ))}
                </div>
            )}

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
                                    {AUDIT_GROUP_NOTE[rule.group] && (
                                        <span className="ml-1 text-pm">{AUDIT_GROUP_NOTE[rule.group]}</span>
                                    )}
                                </span>
                            </label>
                        </li>
                    ))}
                </ul>
            </fieldset>

            <Field
                label="File prompt repo"
                htmlFor={fid('prompt')}
                hint="Disimpan di akar repo ini; nama harus berawalan PROMPT dan berakhiran .md. Kosongkan bila tidak ingin dibuat."
            >
                <TextInput
                    id={fid('prompt')}
                    value={repo.promptFile}
                    placeholder="PROMPT-REPO.md"
                    className="font-mono text-xs"
                    onChange={(e) => onChange({ ...repo, promptFile: e.target.value.trim() })}
                />
            </Field>

            {promptActions && (
                <div className="space-y-2 rounded-lg border border-line bg-ink/50 p-3">
                    <p className="text-xs text-muted">
                        Bot membaca nama file dan fungsi (tanpa .env, vendor, node_modules), lalu menulis daftarnya ke bagian 8 prompt repo.
                        Bagian lain yang sudah kamu isi tidak disentuh dan file lama dicadangkan ke .bak. Memakai konfigurasi TERSIMPAN,
                        jadi simpan pengaturan dulu bila baru mengubah repo ini.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            loading={prompt.busy === 'preview'}
                            disabled={!repo.promptFile || prompt.busy !== null}
                            icon={<FileText className="size-3.5" aria-hidden />}
                            onClick={() => prompt.run(repo.id, false)}
                        >
                            Pratinjau prompt
                        </Button>
                        <Button
                            variant="primary"
                            loading={prompt.busy === 'write'}
                            disabled={!repo.promptFile || prompt.busy !== null}
                            icon={<FileText className="size-3.5" aria-hidden />}
                            onClick={() => prompt.run(repo.id, true)}
                        >
                            Buat atau perbarui prompt
                        </Button>
                    </div>
                    {prompt.error && <p className="text-xs text-fail">{prompt.error}</p>}
                    {prompt.result && (
                        <div className="space-y-2">
                            <p className="text-xs text-muted">
                                {prompt.result.written
                                    ? prompt.result.mode === 'created'
                                        ? 'Prompt dibuat di '
                                        : 'Bagian 8 diperbarui di '
                                    : 'Pratinjau (belum ditulis) untuk '}
                                <span className="font-mono text-fg">{prompt.result.filePath}</span>: {prompt.result.fileCount} file
                                terbaca{prompt.result.truncated ? ' (dipotong, tidak lengkap)' : ''}.
                            </p>
                            {prompt.result.preview && (
                                <details>
                                    <summary className="cursor-pointer text-xs text-fg">Lihat isi prompt</summary>
                                    <TextArea
                                        readOnly
                                        rows={14}
                                        value={prompt.result.preview}
                                        className="mt-2 font-mono text-xs"
                                    />
                                </details>
                            )}
                        </div>
                    )}
                </div>
            )}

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
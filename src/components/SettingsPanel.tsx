import { useEffect, useState } from 'react';
import { ChevronDown, Eye, EyeOff, Plus, RefreshCcw, X } from 'lucide-react';
import { emptyRepo, ROLE_BADGE, uniqueId } from '@/lib/repoDefaults';
import type { BotConfig, RepoConfig } from '@/lib/types';
import { RepoEditor } from './RepoEditor';
import { Button } from './ui/Button';
import { Field, TextInput } from './ui/Field';

const MAX_REPOS = 8;

interface Props {
    open: boolean;
    config: BotConfig;
    saving: boolean;
    onChange: (next: BotConfig) => void;
    onSave: () => void;
    onClose: () => void;
    onRerunSetup: () => void;
}

const LEGEND = 'mb-2 font-mono text-[11px] font-medium tracking-widest text-muted uppercase';
const CHECK_ROW =
    'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line bg-ink/40 px-3.5 text-sm transition-colors hover:border-sun/40';

export function SettingsPanel({ open, config, saving, onChange, onSave, onClose, onRerunSetup }: Props) {
    const [revealSecrets, setRevealSecrets] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;

    const setRepo = (index: number, next: RepoConfig) =>
        onChange({ ...config, repos: config.repos.map((r, i) => (i === index ? next : r)) });
    const addRepo = () =>
        onChange({
            ...config,
            repos: [...config.repos, emptyRepo(uniqueId(`repo-${config.repos.length + 1}`, config.repos.map((r) => r.id)))],
        });
    const removeRepo = (index: number) => onChange({ ...config, repos: config.repos.filter((_, i) => i !== index) });

    return (
        <div className="fixed inset-0 z-40">
            <button aria-label="Tutup pengaturan" onClick={onClose} className="absolute inset-0 bg-ink/70 backdrop-blur-sm" />
            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="settings-title"
                className="drawer-in absolute top-0 right-0 flex h-dvh w-full max-w-xl flex-col border-l border-line bg-panel sm:rounded-l-2xl"
            >
                <div className="flex items-center justify-between border-b border-line px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-6">
                    <h2 id="settings-title" className="font-display text-lg font-bold">
                        Pengaturan
                    </h2>
                    <Button variant="ghost" size="md" aria-label="Tutup" onClick={onClose} icon={<X className="size-4" />} />
                </div>

                <div className="flex-1 space-y-8 overflow-y-auto px-5 py-6 sm:px-6">
                    <fieldset className="space-y-4">
                        <legend className={LEGEND}>Project</legend>
                        <Field label="Nama project" htmlFor="cfg-project">
                            <TextInput
                                id="cfg-project"
                                value={config.project}
                                onChange={(e) => onChange({ ...config, project: e.target.value })}
                            />
                        </Field>
                    </fieldset>

                    <fieldset className="space-y-3">
                        <legend className={LEGEND}>Repo ({config.repos.length})</legend>
                        {config.repos.map((repo, i) => (
                            <details key={i} className="group rounded-xl border border-line bg-ink/40">
                                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3.5 py-3">
                                    <span className={`rounded-md px-1.5 py-0.5 font-mono text-xs ${ROLE_BADGE[repo.role]}`}>{repo.id}</span>
                                    <span className="min-w-0 truncate text-sm font-medium text-fg">{repo.name || '(tanpa nama)'}</span>
                                    <span className="ml-auto hidden truncate font-mono text-xs text-muted sm:block" title={repo.path}>
                                        {repo.path.split(/[\\/]/).filter(Boolean).pop()}
                                    </span>
                                    <ChevronDown
                                        className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180"
                                        aria-hidden
                                    />
                                </summary>
                                <div className="border-t border-line p-4">
                                    <RepoEditor
                                        idPrefix={`cfg-${i}`}
                                        repo={repo}
                                        takenIds={config.repos.filter((_, j) => j !== i).map((r) => r.id)}
                                        onChange={(next) => setRepo(i, next)}
                                        onRemove={config.repos.length > 1 ? () => removeRepo(i) : undefined}
                                        promptActions
                                    />
                                </div>
                            </details>
                        ))}
                        {config.repos.length < MAX_REPOS && (
                            <Button icon={<Plus className="size-3.5" aria-hidden />} onClick={addRepo}>
                                Tambah repo
                            </Button>
                        )}
                    </fieldset>

                    <fieldset className="space-y-2.5">
                        <legend className={LEGEND}>Fitur</legend>
                        <label className={CHECK_ROW}>
                            <input
                                type="checkbox"
                                checked={config.features.postman}
                                onChange={(e) => onChange({ ...config, features: { ...config.features, postman: e.target.checked } })}
                                className="size-4 accent-[var(--color-sun)]"
                            />
                            Postman (Newman)
                        </label>
                        <label className={CHECK_ROW}>
                            <input
                                type="checkbox"
                                checked={config.features.chrome}
                                onChange={(e) => onChange({ ...config, features: { ...config.features, chrome: e.target.checked } })}
                                className="size-4 accent-[var(--color-sun)]"
                            />
                            Uji Chrome (Playwright)
                        </label>
                    </fieldset>

                    <fieldset className="space-y-4">
                        <legend className={LEGEND}>Token</legend>
                        <Field label="Token admin" htmlFor="cfg-tokenAdmin" hint="Dipakai Newman dan login otomatis di Chrome.">
                            <TextInput
                                id="cfg-tokenAdmin"
                                type={revealSecrets ? 'text' : 'password'}
                                value={config.tokenAdmin}
                                placeholder="eyJhbGciOi..."
                                className="font-mono text-xs"
                                onChange={(e) => onChange({ ...config, tokenAdmin: e.target.value })}
                            />
                        </Field>
                        <Field label="Token player / pengguna" htmlFor="cfg-tokenPlayer" hint="Dipakai Newman untuk endpoint non-admin.">
                            <TextInput
                                id="cfg-tokenPlayer"
                                type={revealSecrets ? 'text' : 'password'}
                                value={config.tokenPlayer}
                                placeholder="eyJhbGciOi..."
                                className="font-mono text-xs"
                                onChange={(e) => onChange({ ...config, tokenPlayer: e.target.value })}
                            />
                        </Field>
                        <Field
                            label="Key localStorage token admin di FE"
                            htmlFor="cfg-tokenStorageKey"
                            hint="Dipakai uji Chrome untuk menyuntik token. Kosongkan untuk melewati."
                        >
                            <TextInput
                                id="cfg-tokenStorageKey"
                                value={config.tokenStorageKey}
                                className="font-mono text-xs"
                                onChange={(e) => onChange({ ...config, tokenStorageKey: e.target.value })}
                            />
                        </Field>
                        <Button
                            variant="ghost"
                            onClick={() => setRevealSecrets((v) => !v)}
                            icon={revealSecrets ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        >
                            {revealSecrets ? 'Sembunyikan token' : 'Tampilkan token'}
                        </Button>
                    </fieldset>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
                    <Button variant="ghost" icon={<RefreshCcw className="size-3.5" aria-hidden />} onClick={onRerunSetup}>
                        Setup ulang
                    </Button>
                    <div className="flex gap-2">
                        <Button size="md" variant="ghost" onClick={onClose}>
                            Batal
                        </Button>
                        <Button size="md" variant="primary" loading={saving} onClick={onSave}>
                            Simpan pengaturan
                        </Button>
                    </div>
                </div>
            </aside>
        </div>
    );
}

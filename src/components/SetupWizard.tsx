'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Bot, Check, Minus, Plus } from 'lucide-react';
import { emptyRepo, REPO_STACKS, ROLE_BADGE, uniqueId } from '@/lib/repoDefaults';
import type { BotConfig, RepoConfig, RepoRole } from '@/lib/types';
import { RepoEditor } from './RepoEditor';
import { Button } from './ui/Button';
import { Field, TextInput } from './ui/Field';
import { requestRepoPrompt } from '@/hooks/useRepoPrompt';

const MAX_REPOS = 8;
const DEFAULT_ROLES: RepoRole[] = ['backend', 'frontend'];
const CHECK_ROW =
    'flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-line bg-ink/40 p-3.5 transition-colors hover:border-sun/40';

type Step =
    | { type: 'project' }
    | { type: 'count' }
    | { type: 'repo'; index: number }
    | { type: 'access' }
    | { type: 'summary' };

function resizeRepos(repos: RepoConfig[], count: number): RepoConfig[] {
    if (count <= repos.length) return repos.slice(0, count);
    const next = [...repos];
    while (next.length < count) {
        const i = next.length;
        const role: RepoRole = count === 1 ? 'other' : (DEFAULT_ROLES[i] ?? 'other');
        next.push(emptyRepo(uniqueId(`repo-${i + 1}`, next.map((r) => r.id)), role));
    }
    return next;
}

interface Props {
    initial: BotConfig;
    saving: boolean;
    onFinish: (config: BotConfig) => Promise<boolean>;
    onCancel?: () => void;
}

export function SetupWizard({ initial, saving, onFinish, onCancel }: Props) {
    const [draft, setDraft] = useState<BotConfig>(() => ({
        ...initial,
        repos: initial.repos.length > 0 ? initial.repos : resizeRepos([], 2),
    }));
    const [stepIndex, setStepIndex] = useState(0);
    const [failed, setFailed] = useState(false);
    const [makePrompts, setMakePrompts] = useState(true);
    const steps = useMemo<Step[]>(
        () => [
            { type: 'project' },
            { type: 'count' },
            ...draft.repos.map((_, index) => ({ type: 'repo' as const, index })),
            { type: 'access' },
            { type: 'summary' },
        ],
        [draft.repos],
    );
    const step = steps[Math.min(stepIndex, steps.length - 1)];
    const isLast = stepIndex >= steps.length - 1;

    const setRepo = (index: number, next: RepoConfig) =>
        setDraft((d) => ({ ...d, repos: d.repos.map((r, i) => (i === index ? next : r)) }));

    const canNext = (() => {
        if (step.type === 'project') return draft.project.trim().length > 0;
        if (step.type === 'repo') {
            const repo = draft.repos[step.index];
            const others = draft.repos.filter((_, i) => i !== step.index).map((r) => r.id);
            return repo.name.trim() !== '' && repo.path.trim() !== '' && !others.includes(repo.id);
        }
        return true;
    })();

    const finish = async () => {
        setFailed(false);
        const ok = await onFinish({ ...draft, project: draft.project.trim(), setupDone: true });
        if (!ok) {
            setFailed(true);
            return;
        }
        // Config sudah tersimpan, jadi server bisa membaca repo dari config (client hanya kirim id).
        if (makePrompts) {
            for (const repo of draft.repos) {
                if (repo.promptFile) await requestRepoPrompt(repo.id, true).catch(() => undefined);
            }
        }
    };

    const labelFor = (s: Step) =>
        s.type === 'project' ? 'Project' : s.type === 'count' ? 'Jumlah repo' : s.type === 'repo' ? `Repo ${s.index + 1}` : s.type === 'access' ? 'Fitur' : 'Ringkasan';

    const progress = Math.round(((Math.min(stepIndex, steps.length - 1) + 1) / steps.length) * 100);

    return (
        <div className="min-h-dvh px-4 py-8 sm:py-12">
            <div className="mx-auto max-w-2xl">
                <div className="mb-6 flex items-center gap-3.5 sm:mb-8">
                    <div className="logo-glow grid size-12 shrink-0 place-items-center rounded-xl">
                        <Bot className="size-6" aria-hidden />
                    </div>
                    <div className="min-w-0">
                        <h1 className="font-display text-xl leading-tight font-bold text-fg sm:text-2xl">Setup AI Bot Pribadi</h1>
                        <p className="mt-1 text-sm text-muted">Beberapa langkah singkat supaya bot paham project Anda.</p>
                    </div>
                </div>

                <div className="mb-6" aria-label="Langkah setup">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden>
                        <div className="h-full rounded-full bg-sun transition-all duration-300" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted" aria-live="polite">
                        Langkah {Math.min(stepIndex, steps.length - 1) + 1} dari {steps.length}
                        <span className="text-fg"> · {labelFor(step)}</span>
                    </p>
                    <ol className="mt-3 hidden flex-wrap gap-1.5 sm:flex">
                        {steps.map((s, i) => (
                            <li
                                key={i}
                                aria-current={i === stepIndex ? 'step' : undefined}
                                className={`rounded-lg border px-3 py-1 text-xs ${
                                    i === stepIndex
                                        ? 'border-sun/60 bg-sun/10 text-fg'
                                        : i < stepIndex
                                          ? 'border-line text-muted'
                                          : 'border-line/60 text-muted/60'
                                }`}
                            >
                                {i < stepIndex && <Check className="mr-1 inline size-3 text-pass" aria-hidden />}
                                {labelFor(s)}
                            </li>
                        ))}
                    </ol>
                </div>

                <section key={stepIndex} className="step-in card-surface rounded-2xl border border-line p-5 sm:p-6">
                    {step.type === 'project' && (
                        <div className="space-y-4">
                            <h2 className="font-display text-lg font-semibold">Apa nama project Anda?</h2>
                            <Field label="Nama project" htmlFor="wiz-project" hint="Tampil di header. Bisa diganti kapan saja di Pengaturan.">
                                <TextInput
                                    id="wiz-project"
                                    autoFocus
                                    value={draft.project}
                                    placeholder="mis. Toko Online Saya"
                                    onChange={(e) => setDraft((d) => ({ ...d, project: e.target.value }))}
                                />
                            </Field>
                        </div>
                    )}

                    {step.type === 'count' && (
                        <div className="space-y-5">
                            <div>
                                <h2 className="font-display text-lg font-semibold">Ada berapa repo?</h2>
                                <p className="mt-1 text-sm text-muted">
                                    Hitung semua folder kode yang ingin dikelola bot (backend, frontend, mobile, dan seterusnya).
                                </p>
                            </div>
                            <div className="flex items-center gap-4">
                                <Button
                                    size="md"
                                    aria-label="Kurangi jumlah repo"
                                    disabled={draft.repos.length <= 1}
                                    icon={<Minus className="size-4" aria-hidden />}
                                    onClick={() => setDraft((d) => ({ ...d, repos: resizeRepos(d.repos, d.repos.length - 1) }))}
                                />
                                <span className="w-14 text-center font-display text-4xl font-bold text-fg" aria-live="polite">
                                    {draft.repos.length}
                                </span>
                                <Button
                                    size="md"
                                    aria-label="Tambah jumlah repo"
                                    disabled={draft.repos.length >= MAX_REPOS}
                                    icon={<Plus className="size-4" aria-hidden />}
                                    onClick={() => setDraft((d) => ({ ...d, repos: resizeRepos(d.repos, d.repos.length + 1) }))}
                                />
                            </div>
                        </div>
                    )}

                    {step.type === 'repo' && (
                        <div className="space-y-4">
                            <div>
                                <h2 className="font-display text-lg font-semibold">
                                    Repo {step.index + 1} dari {draft.repos.length}
                                </h2>
                                <p className="mt-1 text-sm text-muted">
                                    Isi path lalu tekan Pindai: bot membaca struktur folder dan menyarankan prefix, peran, serta perintah cek.
                                </p>
                            </div>
                            <RepoEditor
                                key={step.index}
                                idPrefix={`wiz-${step.index}`}
                                repo={draft.repos[step.index]}
                                takenIds={draft.repos.filter((_, i) => i !== step.index).map((r) => r.id)}
                                onChange={(next) => setRepo(step.index, next)}
                            />
                        </div>
                    )}

                    {step.type === 'access' && (
                        <div className="space-y-5">
                            <div>
                                <h2 className="font-display text-lg font-semibold">Fitur dan akses</h2>
                                <p className="mt-1 text-sm text-muted">Semua opsional. Bisa diubah lagi di Pengaturan.</p>
                            </div>
                            <label className={CHECK_ROW}>
                                <input
                                    type="checkbox"
                                    checked={draft.features.postman}
                                    onChange={(e) => setDraft((d) => ({ ...d, features: { ...d.features, postman: e.target.checked } }))}
                                    className="mt-1 size-4 accent-[var(--color-sun)]"
                                />
                                <span>
                                    <span className="block text-sm font-medium text-fg">Postman (Newman)</span>
                                    <span className="text-xs text-muted">Halaman Postman dan uji collection. Collection disimpan di folder postman/ pada repo backend.</span>
                                </span>
                            </label>
                            <label className={CHECK_ROW}>
                                <input
                                    type="checkbox"
                                    checked={draft.features.chrome}
                                    onChange={(e) => setDraft((d) => ({ ...d, features: { ...d.features, chrome: e.target.checked } }))}
                                    className="mt-1 size-4 accent-[var(--color-sun)]"
                                />
                                <span>
                                    <span className="block text-sm font-medium text-fg">Uji Chrome (Playwright)</span>
                                    <span className="text-xs text-muted">
                                        Memakai “URL dev / halaman uji” milik repo frontend dan Chrome yang dibuka lewat Buka-Chrome-Bot.bat.
                                    </span>
                                </span>
                            </label>
                            {(draft.features.postman || draft.features.chrome) && (
                                <div className="space-y-4">
                                    <Field label="Token admin" htmlFor="wiz-token-admin" hint="Dipakai Newman (dan Chrome bila key localStorage diisi).">
                                        <TextInput
                                            id="wiz-token-admin"
                                            type="password"
                                            value={draft.tokenAdmin}
                                            className="font-mono text-xs"
                                            onChange={(e) => setDraft((d) => ({ ...d, tokenAdmin: e.target.value }))}
                                        />
                                    </Field>
                                    <Field label="Token player / pengguna" htmlFor="wiz-token-player" hint="Untuk endpoint non-admin.">
                                        <TextInput
                                            id="wiz-token-player"
                                            type="password"
                                            value={draft.tokenPlayer}
                                            className="font-mono text-xs"
                                            onChange={(e) => setDraft((d) => ({ ...d, tokenPlayer: e.target.value }))}
                                        />
                                    </Field>
                                    {draft.features.chrome && (
                                        <Field
                                            label="Key localStorage token admin di FE"
                                            htmlFor="wiz-token-key"
                                            hint="Kosongkan bila bot tidak perlu menyuntik token ke browser."
                                        >
                                            <TextInput
                                                id="wiz-token-key"
                                                value={draft.tokenStorageKey}
                                                placeholder="mis. admin_token"
                                                className="font-mono text-xs"
                                                onChange={(e) => setDraft((d) => ({ ...d, tokenStorageKey: e.target.value }))}
                                            />
                                        </Field>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {step.type === 'summary' && (
                        <div className="space-y-4">
                            <h2 className="font-display text-lg font-semibold">Ringkasan</h2>
                            <p className="text-sm text-muted">
                                Project <span className="font-medium text-fg">{draft.project}</span>, {draft.repos.length} repo.
                            </p>
                            <ul className="space-y-2">
                                {draft.repos.map((r) => (
                                    <li key={r.id} className="rounded-xl border border-line bg-ink/40 px-3.5 py-3">
                                        <div className="flex items-center gap-2.5">
                                            <span className={`rounded-md px-1.5 py-0.5 font-mono text-xs ${ROLE_BADGE[r.role]}`}>{r.id}</span>
                                            <span className="text-sm font-medium text-fg">{r.name}</span>
                                        </div>
                                        <p className="mt-1 truncate font-mono text-xs text-muted" title={r.path}>
                                            {r.path}
                                        </p>
                                        <p className="mt-1 text-xs text-muted">
                                            {REPO_STACKS.find((s) => s.value === r.stack)?.label}, {r.prefixes.filter((p) => p.trim()).length} prefix,{' '}
                                            {r.checkCommands.filter((c) => c.trim()).length} perintah cek
                                            {r.auditRules.length > 0 && `, ${r.auditRules.length} aturan audit`}
                                            {r.focusFile && `, fokus ${r.focusFile}`}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                            <p className="text-xs text-muted">
                                Fitur aktif: {[draft.features.postman && 'Postman', draft.features.chrome && 'Uji Chrome'].filter(Boolean).join(', ') || 'tidak ada'}.
                            </p>
                            <label className={CHECK_ROW}>
                                <input
                                    type="checkbox"
                                    checked={makePrompts}
                                    onChange={(e) => setMakePrompts(e.target.checked)}
                                    className="mt-1 size-4 accent-[var(--color-sun)]"
                                />
                                <span>
                                    <span className="block text-sm font-medium text-fg">Buat prompt tiap repo setelah disimpan</span>
                                    <span className="text-xs text-muted">
                                        Ditulis di akar tiap repo (nama file diatur di editor repo). Isinya daftar file dan fungsi. Bisa diulang kapan saja lewat
                                        Pengaturan.
                                    </span>
                                </span>
                            </label>
                            {failed && <p className="text-sm text-fail">Gagal menyimpan konfigurasi. Coba lagi.</p>}
                        </div>
                    )}
                </section>

                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex gap-2">
                        {stepIndex > 0 && (
                            <Button
                                size="md"
                                className="flex-1 sm:flex-none"
                                icon={<ArrowLeft className="size-4" aria-hidden />}
                                onClick={() => setStepIndex((i) => i - 1)}
                            >
                                Kembali
                            </Button>
                        )}
                        {onCancel && (
                            <Button size="md" variant="ghost" className="flex-1 sm:flex-none" onClick={onCancel}>
                                Batal
                            </Button>
                        )}
                    </div>
                    {isLast ? (
                        <Button
                            size="md"
                            variant="primary"
                            className="w-full sm:w-auto"
                            loading={saving}
                            icon={<Check className="size-4" aria-hidden />}
                            onClick={finish}
                        >
                            Simpan dan mulai
                        </Button>
                    ) : (
                        <Button
                            size="md"
                            variant="primary"
                            className="w-full sm:w-auto"
                            disabled={!canNext}
                            icon={<ArrowRight className="size-4" aria-hidden />}
                            onClick={() => setStepIndex((i) => i + 1)}
                        >
                            Lanjut
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}

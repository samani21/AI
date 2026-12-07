'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LogIn, Plus, Settings2, Trash2 } from 'lucide-react';
import type { LoginBusy } from '@/hooks/usePostmanLogin';
import { flattenLeaves } from '@/lib/jsonPath';
import type {
    PostmanEnvName,
    PostmanLoginConfig,
    PostmanLoginMap,
    PostmanLoginNeed,
    PostmanRequestInfo,
} from '@/lib/types';
import { Button } from './ui/Button';
import { Field, TextArea, TextInput } from './ui/Field';

const NAME_RE = /^[A-Za-z_][\w.-]*$/;
const LOGIN_NAME_RE = /login|masuk|sign.?in/i;
const IDENTITY_RE = /email|user|login|phone|hp/i;
const PASSWORD_RE = /pass|pin|sandi/i;
const SELECT =
    'h-10 w-full rounded-lg border border-line bg-ink/60 px-3 text-sm text-fg transition-all hover:border-muted/50 focus:border-sun/60 focus:ring-4 focus:ring-sun/15 focus:outline-none';

interface Draft {
    requestKey: string;
    identityField: string;
    identityVar: string;
    passwordField: string;
    passwordVar: string;
    maps: PostmanLoginMap[];
}

/** Nama field yang bisa diisi di body request (field form, atau isi JSON untuk body raw). */
function fieldNamesOf(req: PostmanRequestInfo | undefined): string[] {
    if (!req) return [];
    if (req.mode === 'raw') {
        try {
            return flattenLeaves(JSON.parse(req.raw)).map((l) => l.path);
        } catch {
            return [];
        }
    }
    return req.fields.filter((f) => f.kind === 'text' && f.key !== '').map((f) => f.key);
}

function guessFields(req: PostmanRequestInfo | undefined): { identityField: string; passwordField: string } {
    const names = fieldNamesOf(req);
    return {
        identityField: names.find((n) => IDENTITY_RE.test(n)) ?? '',
        passwordField: names.find((n) => PASSWORD_RE.test(n)) ?? '',
    };
}

/** Nama variabel env yang disarankan untuk sebuah path respons. */
function suggestVar(path: string): string {
    const last = path.split(/[.[\]]+/).filter(Boolean).pop() ?? 'value';
    if (/token/i.test(last)) return /refresh/i.test(last) ? 'refreshToken' : 'token';
    return last.replace(/[^\w.-]/g, '_');
}

function initialDraft(
    config: PostmanLoginConfig | null,
    requests: PostmanRequestInfo[],
    postmanPath: string | null,
): Draft {
    if (config && config.postmanRelPath === postmanPath) {
        return {
            requestKey: config.requestKey,
            identityField: config.identity.field,
            identityVar: config.identity.envVar || 'email',
            passwordField: config.password.field,
            passwordVar: config.password.envVar,
            maps: config.maps,
        };
    }
    const guess = requests.find((r) => LOGIN_NAME_RE.test(r.name));
    return {
        requestKey: guess?.key ?? '',
        ...guessFields(guess),
        identityVar: 'email',
        passwordVar: 'password',
        maps: [],
    };
}

function validate(c: PostmanLoginConfig): string {
    if (c.identity.field !== '' && !NAME_RE.test(c.identity.envVar)) return 'Nama variabel env untuk identitas tidak valid.';
    if (c.password.field === '' || !NAME_RE.test(c.password.envVar)) {
        return 'Isi nama field password dan nama variabel env password.';
    }
    if (c.maps.length === 0) {
        return 'Tambahkan minimal satu pemetaan respons ke env (mis. data.access_token ke token).';
    }
    if (c.maps.some((m) => m.path === '' || !NAME_RE.test(m.envVar))) {
        return 'Setiap pemetaan perlu path respons dan nama variabel env yang valid.';
    }
    return '';
}

// ---------- Modal isian env yang kosong ----------

interface ModalProps {
    needs: PostmanLoginNeed[];
    envLabel: string;
    onSubmit: (values: Record<string, string>, secretKeys: string[]) => void;
    onCancel: () => void;
}

function NeedsModal({ needs, envLabel, onSubmit, onCancel }: ModalProps) {
    const [values, setValues] = useState<Record<string, string>>({});

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onCancel]);

    const complete = needs.every((n) => (values[n.envVar] ?? '') !== '');

    const submit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!complete) return;
        onSubmit(
            values,
            needs.filter((n) => n.kind === 'password').map((n) => n.envVar),
        );
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-needs-title"
            className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
        >
            <form onSubmit={submit} className="card-surface w-full max-w-md space-y-4 rounded-2xl border border-line p-5">
                <h3 id="login-needs-title" className="font-display text-sm font-semibold text-fg">
                    Lengkapi env {envLabel} dulu
                </h3>
                <p className="text-xs text-muted">
                    Login butuh nilai di bawah, dan di env {envLabel} nilainya masih kosong. Isi sekarang: nilainya disimpan ke env,
                    lalu login dilanjutkan.
                </p>
                {needs.map((n, i) => (
                    <Field
                        key={n.envVar}
                        label={n.kind === 'password' ? 'Password' : 'Email atau username'}
                        htmlFor={`login-need-${n.envVar}`}
                        hint={`Disimpan di variabel env ${n.envVar}`}
                    >
                        <TextInput
                            id={`login-need-${n.envVar}`}
                            type={n.kind === 'password' ? 'password' : 'text'}
                            autoFocus={i === 0}
                            value={values[n.envVar] ?? ''}
                            onChange={(e) => setValues((prev) => ({ ...prev, [n.envVar]: e.target.value }))}
                        />
                    </Field>
                ))}
                <div className="flex justify-end gap-2">
                    <Button onClick={onCancel}>Batal</Button>
                    <Button type="submit" variant="primary" disabled={!complete}>
                        Simpan dan login
                    </Button>
                </div>
            </form>
        </div>
    );
}

// ---------- Pengaturan login ----------

interface SettingsProps {
    postmanPath: string | null;
    requests: PostmanRequestInfo[];
    envKeys: string[];
    config: PostmanLoginConfig | null;
    busy: LoginBusy;
    onSave: (draft: PostmanLoginConfig) => Promise<string | null>;
    onFetchSample: (draft: PostmanLoginConfig, onBody: (body: string) => void) => void;
}

function LoginSettings({ postmanPath, requests, envKeys, config, busy, onSave, onFetchSample }: SettingsProps) {
    const [draft, setDraft] = useState<Draft>(() => initialDraft(config, requests, postmanPath));
    const [sample, setSample] = useState('');
    const [error, setError] = useState('');

    const request = requests.find((r) => r.key === draft.requestKey);
    const names = useMemo(() => fieldNamesOf(request), [request]);
    const leaves = useMemo(() => {
        if (sample.trim() === '') return { items: [] as ReturnType<typeof flattenLeaves>, problem: '' };
        try {
            return { items: flattenLeaves(JSON.parse(sample)), problem: '' };
        } catch {
            return { items: [] as ReturnType<typeof flattenLeaves>, problem: 'Teks bukan JSON yang valid.' };
        }
    }, [sample]);

    const patch = (change: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...change }));

    const chooseRequest = (key: string) => {
        patch({ requestKey: key, ...guessFields(requests.find((r) => r.key === key)) });
    };

    const addMap = (path: string) => {
        if (draft.maps.some((m) => m.path === path)) return;
        patch({ maps: [...draft.maps, { path, envVar: suggestVar(path) }] });
    };
    const patchMap = (index: number, change: Partial<PostmanLoginMap>) =>
        patch({ maps: draft.maps.map((m, i) => (i === index ? { ...m, ...change } : m)) });
    const removeMap = (index: number) => patch({ maps: draft.maps.filter((_, i) => i !== index) });

    const build = (): PostmanLoginConfig | null => {
        if (!request) return null;
        const identityField = draft.identityField.trim();
        return {
            postmanRelPath: postmanPath ?? '',
            requestKey: request.key,
            requestName: request.name,
            identity: { field: identityField, envVar: identityField === '' ? '' : draft.identityVar.trim() },
            password: { field: draft.passwordField.trim(), envVar: draft.passwordVar.trim() },
            maps: draft.maps
                .map((m) => ({ path: m.path.trim(), envVar: m.envVar.trim() }))
                .filter((m) => m.path !== '' || m.envVar !== ''),
        };
    };

    const handleSample = () => {
        const built = build();
        if (!built) {
            setError('Pilih request login dulu.');
            return;
        }
        if (built.password.field === '' || !NAME_RE.test(built.password.envVar)) {
            setError('Isi nama field password dan variabel env password dulu.');
            return;
        }
        setError('');
        onFetchSample(built, setSample);
    };

    const handleSave = async () => {
        const built = build();
        if (!built) {
            setError('Pilih request login dulu.');
            return;
        }
        const problem = validate(built);
        if (problem) {
            setError(problem);
            return;
        }
        setError('');
        setError((await onSave(built)) ?? '');
    };

    return (
        <div className="space-y-4 rounded-lg border border-line bg-ink p-3">
            <datalist id="login-env-keys">
                {envKeys.map((k) => (
                    <option key={k} value={k} />
                ))}
            </datalist>
            <datalist id="login-field-names">
                {names.map((n) => (
                    <option key={n} value={n} />
                ))}
            </datalist>

            <p className="text-xs text-muted">
                Atur sekali per project. Bot mengisi body request login dari variabel env, lalu menyimpan nilai dari respons ke
                variabel env yang kamu tentukan.
            </p>

            <Field label="1. Request login" htmlFor="login-request" hint="Dipilih dari collection yang sedang dibuka.">
                <select
                    id="login-request"
                    className={SELECT}
                    value={draft.requestKey}
                    onChange={(e) => chooseRequest(e.target.value)}
                >
                    <option value="">(pilih request login)</option>
                    {requests.map((r) => (
                        <option key={r.key} value={r.key}>
                            {r.method} {r.folder ? `${r.folder} / ` : ''}
                            {r.name}
                        </option>
                    ))}
                </select>
            </Field>

            <div className="space-y-3">
                <div className="text-sm font-medium text-fg">2. Isian login (diambil dari env)</div>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Field identitas di body" htmlFor="login-identity-field" hint="Email atau username. Kosongkan bila tidak ada.">
                        <TextInput
                            id="login-identity-field"
                            list="login-field-names"
                            value={draft.identityField}
                            placeholder="mis. email"
                            onChange={(e) => patch({ identityField: e.target.value })}
                        />
                    </Field>
                    <Field label="Variabel env identitas" htmlFor="login-identity-var">
                        <TextInput
                            id="login-identity-var"
                            list="login-env-keys"
                            value={draft.identityVar}
                            placeholder="mis. email"
                            disabled={draft.identityField.trim() === ''}
                            onChange={(e) => patch({ identityVar: e.target.value })}
                        />
                    </Field>
                    <Field label="Field password di body" htmlFor="login-password-field">
                        <TextInput
                            id="login-password-field"
                            list="login-field-names"
                            value={draft.passwordField}
                            placeholder="mis. password"
                            onChange={(e) => patch({ passwordField: e.target.value })}
                        />
                    </Field>
                    <Field label="Variabel env password" htmlFor="login-password-var">
                        <TextInput
                            id="login-password-var"
                            list="login-env-keys"
                            value={draft.passwordVar}
                            placeholder="mis. password"
                            onChange={(e) => patch({ passwordVar: e.target.value })}
                        />
                    </Field>
                </div>
            </div>

            <div className="space-y-3">
                <div className="text-sm font-medium text-fg">3. Contoh respons login</div>
                <TextArea
                    className="min-h-28"
                    value={sample}
                    aria-label="Contoh respons login"
                    placeholder="Tempel respons login dari collection di sini, atau klik tombol di bawah untuk mengambilnya otomatis"
                    onChange={(e) => setSample(e.target.value)}
                />
                <Button disabled={busy !== null} loading={busy === 'sample'} onClick={handleSample}>
                    Ambil dari login langsung
                </Button>
                {leaves.problem && <p className="text-xs text-fail">{leaves.problem}</p>}
                {leaves.items.length > 0 && (
                    <div className="space-y-1.5">
                        <p className="text-xs text-muted">Klik nilai yang mau disimpan ke env:</p>
                        <ul className="max-h-40 space-y-1 overflow-y-auto">
                            {leaves.items.map((leaf) => (
                                <li key={leaf.path}>
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-md border border-line px-2 py-1 text-left font-mono text-[11px] hover:border-sun/60"
                                        onClick={() => addMap(leaf.path)}
                                    >
                                        <Plus className="size-3 shrink-0 text-sun" aria-hidden />
                                        <span className="text-fg">{leaf.path}</span>
                                        <span className="min-w-0 flex-1 truncate text-muted">{leaf.preview}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            <div className="space-y-2">
                <div className="text-sm font-medium text-fg">4. Simpan ke env</div>
                {draft.maps.length === 0 ? (
                    <p className="text-xs text-muted">Belum ada. Klik nilai di contoh respons, atau isi path sendiri nanti.</p>
                ) : (
                    <ul className="space-y-2">
                        {draft.maps.map((m, i) => (
                            <li key={i} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
                                <TextInput
                                    value={m.path}
                                    aria-label="Path di respons"
                                    placeholder="mis. data.access_token"
                                    onChange={(e) => patchMap(i, { path: e.target.value })}
                                />
                                <span className="text-xs text-muted">ke env</span>
                                <TextInput
                                    list="login-env-keys"
                                    value={m.envVar}
                                    aria-label="Variabel env tujuan"
                                    placeholder="mis. token"
                                    onChange={(e) => patchMap(i, { envVar: e.target.value })}
                                />
                                <button
                                    type="button"
                                    aria-label="Hapus pemetaan"
                                    className="rounded p-1 text-muted hover:text-fail"
                                    onClick={() => removeMap(i)}
                                >
                                    <Trash2 className="size-3.5" aria-hidden />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {error && <p className="text-xs text-fail">{error}</p>}
            <Button variant="primary" disabled={busy !== null} loading={busy === 'save'} onClick={handleSave}>
                Simpan pengaturan login
            </Button>
        </div>
    );
}

// ---------- Panel login ----------

interface Props {
    postmanPath: string | null;
    envName: PostmanEnvName;
    requests: PostmanRequestInfo[];
    envKeys: string[];
    config: PostmanLoginConfig | null;
    loaded: boolean;
    busy: LoginBusy;
    message: string;
    failed: boolean;
    needs: PostmanLoginNeed[];
    onLogin: () => void;
    onSaveConfig: (draft: PostmanLoginConfig) => Promise<string | null>;
    onFetchSample: (draft: PostmanLoginConfig, onBody: (body: string) => void) => void;
    onSubmitNeeds: (values: Record<string, string>, secretKeys: string[]) => void;
    onCancelNeeds: () => void;
}

export function PostmanLoginPanel({
    postmanPath,
    envName,
    requests,
    envKeys,
    config,
    loaded,
    busy,
    message,
    failed,
    needs,
    onLogin,
    onSaveConfig,
    onFetchSample,
    onSubmitNeeds,
    onCancelNeeds,
}: Props) {
    const [openSettings, setOpenSettings] = useState(false);
    const envLabel = envName === 'production' ? 'Production' : 'Local';
    const mismatch = config !== null && postmanPath !== null && config.postmanRelPath !== postmanPath;

    const handleLogin = () => {
        // Belum diatur (atau diatur untuk collection lain): buka pengaturan, bukan menebak.
        if (config === null || mismatch) {
            setOpenSettings(true);
            return;
        }
        onLogin();
    };

    const hint = config === null ? 'Belum diatur: klik Pengaturan login (sekali saja).' : '';

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    variant="primary"
                    disabled={!loaded || busy !== null || postmanPath === null}
                    loading={busy === 'login'}
                    icon={<LogIn className="size-3.5" aria-hidden />}
                    onClick={handleLogin}
                >
                    Login ke {envLabel}
                </Button>
                <Button icon={<Settings2 className="size-3.5" aria-hidden />} onClick={() => setOpenSettings((s) => !s)}>
                    Pengaturan login
                </Button>
                <span aria-live="polite" className={`min-w-0 text-xs ${failed ? 'text-fail' : 'text-muted'}`}>
                    {message || hint}
                </span>
            </div>

            {mismatch && (
                <p className="text-xs text-sun">
                    Pengaturan login dibuat untuk collection lain ({config?.postmanRelPath}). Atur ulang untuk collection ini.
                </p>
            )}

            {openSettings && loaded && (
                <LoginSettings
                    key={`${postmanPath ?? ''}|${requests.length}`}
                    postmanPath={postmanPath}
                    requests={requests}
                    envKeys={envKeys}
                    config={config}
                    busy={busy}
                    onSave={onSaveConfig}
                    onFetchSample={onFetchSample}
                />
            )}

            {needs.length > 0 && (
                <NeedsModal needs={needs} envLabel={envLabel} onSubmit={onSubmitNeeds} onCancel={onCancelNeeds} />
            )}
        </div>
    );
}

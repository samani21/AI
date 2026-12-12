'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LogIn, Plus, Settings2, Trash2 } from 'lucide-react';
import type { LoginBusy } from '@/hooks/usePostmanLogin';
import { flattenLeaves } from '@/lib/jsonPath';
import type {
    PostmanEnvName,
    PostmanLoginAccount,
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
const MAX_ACCOUNTS = 10;
const MAX_MAPS = 10;
const SELECT =
    'h-10 w-full rounded-lg border border-line bg-ink/60 px-3 text-sm text-fg transition-all hover:border-muted/50 focus:border-sun/60 focus:ring-4 focus:ring-sun/15 focus:outline-none';

interface DraftAccount {
    name: string;
    identityVar: string;
    passwordVar: string;
    /** True = akun ini memakai request login sendiri (bukan yang bawaan). */
    custom: boolean;
    requestKey: string;
    identityField: string;
    passwordField: string;
    /** True = akun ini menyimpan nilai respons ke variabel env sendiri (bukan pemetaan bawaan). */
    ownMaps: boolean;
    maps: PostmanLoginMap[];
}

interface Draft {
    requestKey: string;
    identityField: string;
    passwordField: string;
    accounts: DraftAccount[];
    maps: PostmanLoginMap[];
}

const plainAccount = (name: string, identityVar: string, passwordVar: string): DraftAccount => ({
    name,
    identityVar,
    passwordVar,
    custom: false,
    requestKey: '',
    identityField: '',
    passwordField: '',
    ownMaps: false,
    maps: [],
});

const toDraftAccount = (a: PostmanLoginAccount): DraftAccount => ({
    name: a.name,
    identityVar: a.identityVar,
    passwordVar: a.passwordVar,
    custom: a.requestKey !== undefined && a.requestKey !== '',
    requestKey: a.requestKey ?? '',
    identityField: a.identityField ?? '',
    passwordField: a.passwordField ?? '',
    ownMaps: (a.maps ?? []).length > 0,
    maps: (a.maps ?? []).map((m) => ({ ...m })),
});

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
        // Pengaturan lama tanpa daftar akun menjadi satu akun dari variabel identity dan password-nya.
        const accounts: DraftAccount[] =
            config.accounts && config.accounts.length > 0
                ? config.accounts.map(toDraftAccount)
                : [plainAccount('Login', config.identity.envVar || 'email', config.password.envVar)];
        return {
            requestKey: config.requestKey,
            identityField: config.identity.field,
            passwordField: config.password.field,
            accounts,
            maps: config.maps,
        };
    }
    const guess = requests.find((r) => LOGIN_NAME_RE.test(r.name));
    return {
        requestKey: guess?.key ?? '',
        ...guessFields(guess),
        accounts: [plainAccount('Login', 'email', 'password')],
        maps: [],
    };
}

function validate(c: PostmanLoginConfig): string {
    if (c.identity.field !== '' && !NAME_RE.test(c.identity.envVar)) return 'Nama variabel env untuk identitas tidak valid.';
    if (c.password.field === '' || !NAME_RE.test(c.password.envVar)) {
        return 'Isi nama field password dan nama variabel env password.';
    }

    const names = new Set<string>();
    const passwordVars = new Set<string>();
    for (const a of c.accounts ?? []) {
        if (a.name === '') return 'Setiap akun perlu nama tombol.';
        const lower = a.name.toLowerCase();
        if (names.has(lower)) return `Nama tombol "${a.name}" dipakai dua kali.`;
        names.add(lower);

        const custom = a.requestKey !== undefined && a.requestKey !== '';
        const usesIdentity = custom ? (a.identityField ?? '') !== '' : c.identity.field !== '';
        if (custom) {
            if ((a.requestName ?? '') === '') return `Akun "${a.name}": pilih request login untuk akun ini.`;
            if ((a.passwordField ?? '') === '') return `Akun "${a.name}": isi nama field password di request khusus.`;
        }
        for (const m of a.maps ?? []) {
            if (m.path === '' || !NAME_RE.test(m.envVar)) {
                return `Akun "${a.name}": setiap pemetaan perlu path respons dan nama variabel env yang valid.`;
            }
        }
        if (usesIdentity && !NAME_RE.test(a.identityVar)) {
            return `Akun "${a.name}": nama variabel env email atau username tidak valid.`;
        }
        if (!NAME_RE.test(a.passwordVar)) return `Akun "${a.name}": nama variabel env password tidak valid.`;
        if (passwordVars.has(a.passwordVar)) {
            return `Akun "${a.name}": variabel env password sama dengan akun lain, pakai nama yang berbeda.`;
        }
        passwordVars.add(a.passwordVar);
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

    const addAccount = () => {
        const n = draft.accounts.length + 1;
        patch({ accounts: [...draft.accounts, plainAccount('', `email_${n}`, `password_${n}`)] });
    };
    const patchAccount = (index: number, change: Partial<DraftAccount>) =>
        patch({ accounts: draft.accounts.map((a, i) => (i === index ? { ...a, ...change } : a)) });
    const removeAccount = (index: number) => patch({ accounts: draft.accounts.filter((_, i) => i !== index) });

    /** Nyalakan atau matikan request khusus. Saat dinyalakan, field diisi dulu dengan nilai bawaan. */
    const toggleCustom = (index: number, on: boolean) => {
        if (!on) {
            patchAccount(index, { custom: false });
            return;
        }
        patchAccount(index, {
            custom: true,
            requestKey: '',
            identityField: draft.identityField,
            passwordField: draft.passwordField,
        });
    };

    const chooseAccountRequest = (index: number, key: string) => {
        const guess = guessFields(requests.find((r) => r.key === key));
        const found = guess.identityField !== '' || guess.passwordField !== '';
        patchAccount(index, {
            requestKey: key,
            identityField: found ? guess.identityField : draft.identityField,
            passwordField: found ? guess.passwordField : draft.passwordField,
        });
    };

    /** Nyalakan atau matikan variabel env sendiri. Saat dinyalakan, diisi salinan pemetaan bawaan supaya tinggal mengganti nama variabel. */
    const toggleOwnMaps = (index: number, on: boolean) => {
        if (!on) {
            patchAccount(index, { ownMaps: false, maps: [] });
            return;
        }
        const base = draft.maps.length > 0 ? draft.maps.map((m) => ({ ...m })) : [{ path: '', envVar: '' }];
        patchAccount(index, { ownMaps: true, maps: base });
    };

    const addAccountMap = (index: number) => {
        const account = draft.accounts[index];
        if (!account || account.maps.length >= MAX_MAPS) return;
        patchAccount(index, { maps: [...account.maps, { path: '', envVar: '' }] });
    };
    const patchAccountMap = (index: number, mapIndex: number, change: Partial<PostmanLoginMap>) => {
        const account = draft.accounts[index];
        if (!account) return;
        patchAccount(index, { maps: account.maps.map((m, i) => (i === mapIndex ? { ...m, ...change } : m)) });
    };
    const removeAccountMap = (index: number, mapIndex: number) => {
        const account = draft.accounts[index];
        if (!account) return;
        patchAccount(index, { maps: account.maps.filter((_, i) => i !== mapIndex) });
    };

    const build = (): PostmanLoginConfig | null => {
        if (!request) return null;
        const identityField = draft.identityField.trim();
        const accounts = draft.accounts.map((a): PostmanLoginAccount => {
            const name = a.name.trim();
            const ownMaps = a.ownMaps
                ? a.maps
                      .map((m) => ({ path: m.path.trim(), envVar: m.envVar.trim() }))
                      .filter((m) => m.path !== '' || m.envVar !== '')
                : [];
            if (!a.custom) {
                return {
                    name,
                    identityVar: identityField === '' ? '' : a.identityVar.trim(),
                    passwordVar: a.passwordVar.trim(),
                    ...(ownMaps.length > 0 ? { maps: ownMaps } : {}),
                };
            }
            const own = requests.find((r) => r.key === a.requestKey);
            const ownIdentity = a.identityField.trim();
            return {
                name,
                identityVar: ownIdentity === '' ? '' : a.identityVar.trim(),
                passwordVar: a.passwordVar.trim(),
                requestKey: a.requestKey,
                requestName: own?.name ?? '',
                identityField: ownIdentity,
                passwordField: a.passwordField.trim(),
                maps: ownMaps,
            };
        });
        // Akun pertama yang memakai request bawaan dicerminkan ke identity.envVar dan password.envVar
        // (bentuk lama tetap terbaca). Bila semua akun khusus, dipakai nama bawaan yang valid.
        const mirror = accounts.find((a) => a.requestKey === undefined);
        return {
            postmanRelPath: postmanPath ?? '',
            requestKey: request.key,
            requestName: request.name,
            identity: { field: identityField, envVar: identityField === '' ? '' : (mirror?.identityVar ?? 'email') },
            password: { field: draft.passwordField.trim(), envVar: mirror?.passwordVar ?? 'password' },
            maps: draft.maps
                .map((m) => ({ path: m.path.trim(), envVar: m.envVar.trim() }))
                .filter((m) => m.path !== '' || m.envVar !== ''),
            accounts,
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
        const emptyOwn = draft.accounts.find(
            (a) => a.ownMaps && a.maps.every((m) => m.path.trim() === '' && m.envVar.trim() === ''),
        );
        if (emptyOwn) {
            setError(
                `Akun "${emptyOwn.name.trim() || '(tanpa nama)'}": isi pemetaan variabel env, atau matikan pilihan variabel env berbeda.`,
            );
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

    const usesIdentity = draft.identityField.trim() !== '';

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
                Atur sekali per project. Bot mengisi body request login dari variabel env akun yang dipilih, lalu menyimpan nilai
                dari respons ke variabel env yang kamu tentukan.
            </p>

            <Field label="1. Request login" htmlFor="login-request" hint="Dipilih dari collection yang sedang dibuka. Dipakai semua akun, kecuali akun yang diberi request lain.">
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
                <div className="text-sm font-medium text-fg">2. Nama field di body login</div>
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
                    <Field label="Field password di body" htmlFor="login-password-field">
                        <TextInput
                            id="login-password-field"
                            list="login-field-names"
                            value={draft.passwordField}
                            placeholder="mis. password"
                            onChange={(e) => patch({ passwordField: e.target.value })}
                        />
                    </Field>
                </div>
            </div>

            <div className="space-y-3">
                <div className="text-sm font-medium text-fg">3. Akun login (satu tombol per akun)</div>
                <p className="text-xs text-muted">
                    Isi nama tombol (mis. Login si A) dan nama variabel env tempat email dan password akun itu disimpan. Nilainya
                    tidak disimpan di sini: isi di Variabel env, atau lewat kotak isian yang muncul saat tombolnya diklik pertama
                    kali. Akun boleh memakai request login yang berbeda, dan boleh menyimpan token ke variabel env yang berbeda
                    (mis. token_customer): centang pilihannya di bawah nama tombol.
                </p>
                <ul className="space-y-3">
                    {draft.accounts.map((a, i) => {
                        const own = requests.find((r) => r.key === a.requestKey);
                        const ownNames = fieldNamesOf(own);
                        const identityOn = a.custom ? a.identityField.trim() !== '' : usesIdentity;
                        return (
                            <li key={i} className="space-y-3 rounded-lg border border-line p-3">
                                <datalist id={`login-account-${i}-fields`}>
                                    {ownNames.map((n) => (
                                        <option key={n} value={n} />
                                    ))}
                                </datalist>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <Field label="Nama tombol" htmlFor={`login-account-${i}-name`}>
                                        <TextInput
                                            id={`login-account-${i}-name`}
                                            value={a.name}
                                            placeholder="mis. Login si A"
                                            maxLength={40}
                                            onChange={(e) => patchAccount(i, { name: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Variabel env email atau username" htmlFor={`login-account-${i}-identity`}>
                                        <TextInput
                                            id={`login-account-${i}-identity`}
                                            list="login-env-keys"
                                            value={a.identityVar}
                                            placeholder="mis. email_a"
                                            disabled={!identityOn}
                                            onChange={(e) => patchAccount(i, { identityVar: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Variabel env password" htmlFor={`login-account-${i}-password`}>
                                        <TextInput
                                            id={`login-account-${i}-password`}
                                            list="login-env-keys"
                                            value={a.passwordVar}
                                            placeholder="mis. password_a"
                                            onChange={(e) => patchAccount(i, { passwordVar: e.target.value })}
                                        />
                                    </Field>
                                </div>

                                <label className="flex items-center gap-2 text-xs text-fg">
                                    <input
                                        type="checkbox"
                                        checked={a.custom}
                                        onChange={(e) => toggleCustom(i, e.target.checked)}
                                    />
                                    Request login khusus akun ini (endpoint berbeda dari bawaan)
                                </label>

                                {a.custom && (
                                    <div className="space-y-3 rounded-lg border border-line bg-panel/40 p-3">
                                        <Field
                                            label="Request login khusus"
                                            htmlFor={`login-account-${i}-request`}
                                            hint="Dipilih dari collection yang sama."
                                        >
                                            <select
                                                id={`login-account-${i}-request`}
                                                className={SELECT}
                                                value={a.requestKey}
                                                onChange={(e) => chooseAccountRequest(i, e.target.value)}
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
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Field
                                                label="Field identitas di body"
                                                htmlFor={`login-account-${i}-identity-field`}
                                                hint="Kosongkan bila request ini tanpa identitas."
                                            >
                                                <TextInput
                                                    id={`login-account-${i}-identity-field`}
                                                    list={`login-account-${i}-fields`}
                                                    value={a.identityField}
                                                    placeholder="mis. email"
                                                    onChange={(e) => patchAccount(i, { identityField: e.target.value })}
                                                />
                                            </Field>
                                            <Field label="Field password di body" htmlFor={`login-account-${i}-password-field`}>
                                                <TextInput
                                                    id={`login-account-${i}-password-field`}
                                                    list={`login-account-${i}-fields`}
                                                    value={a.passwordField}
                                                    placeholder="mis. password"
                                                    onChange={(e) => patchAccount(i, { passwordField: e.target.value })}
                                                />
                                            </Field>
                                        </div>
                                    </div>
                                )}

                                <label className="flex items-center gap-2 text-xs text-fg">
                                    <input
                                        type="checkbox"
                                        checked={a.ownMaps}
                                        onChange={(e) => toggleOwnMaps(i, e.target.checked)}
                                    />
                                    Simpan token ke variabel env berbeda (bukan pemetaan bawaan di bagian 5)
                                </label>

                                {a.ownMaps && (
                                    <div className="space-y-2 rounded-lg border border-line bg-panel/40 p-3">
                                        <div className="text-xs font-medium text-fg">Simpan ke env (khusus akun ini)</div>
                                        <p className="text-xs text-muted">
                                            Ganti nama variabel di kanan, mis. token menjadi token_customer. Boleh sama dengan akun
                                            lain. Endpoint yang butuh token ini harus memakai variabel yang sama (mis.
                                            Bearer token_customer dalam kurung kurawal ganda di header).
                                        </p>
                                        {a.maps.length > 0 && (
                                            <ul className="space-y-2">
                                                {a.maps.map((m, j) => (
                                                    <li key={j} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
                                                        <TextInput
                                                            value={m.path}
                                                            aria-label="Path di respons"
                                                            placeholder="mis. data.access_token"
                                                            onChange={(e) => patchAccountMap(i, j, { path: e.target.value })}
                                                        />
                                                        <span className="text-xs text-muted">ke env</span>
                                                        <TextInput
                                                            list="login-env-keys"
                                                            value={m.envVar}
                                                            aria-label="Variabel env tujuan"
                                                            placeholder="mis. token_customer"
                                                            onChange={(e) => patchAccountMap(i, j, { envVar: e.target.value })}
                                                        />
                                                        <button
                                                            type="button"
                                                            aria-label="Hapus pemetaan"
                                                            className="rounded p-1 text-muted hover:text-fail"
                                                            onClick={() => removeAccountMap(i, j)}
                                                        >
                                                            <Trash2 className="size-3.5" aria-hidden />
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        <Button
                                            disabled={a.maps.length >= MAX_MAPS}
                                            icon={<Plus className="size-3.5" aria-hidden />}
                                            onClick={() => addAccountMap(i)}
                                        >
                                            Tambah pemetaan
                                        </Button>
                                    </div>
                                )}

                                <Button
                                    variant="ghost"
                                    disabled={draft.accounts.length <= 1}
                                    icon={<Trash2 className="size-3.5" aria-hidden />}
                                    onClick={() => removeAccount(i)}
                                >
                                    Hapus akun
                                </Button>
                            </li>
                        );
                    })}
                </ul>
                <Button
                    disabled={draft.accounts.length >= MAX_ACCOUNTS}
                    icon={<Plus className="size-3.5" aria-hidden />}
                    onClick={addAccount}
                >
                    Tambah akun
                </Button>
            </div>

            <div className="space-y-3">
                <div className="text-sm font-medium text-fg">4. Contoh respons login</div>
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
                <div className="text-sm font-medium text-fg">5. Simpan ke env (bawaan)</div>
                <p className="text-xs text-muted">Dipakai akun yang tidak punya variabel env sendiri.</p>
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
    /** Nama akun yang sedang login ('' = akun bawaan). */
    busyAccount: string;
    message: string;
    failed: boolean;
    needs: PostmanLoginNeed[];
    onLogin: (account?: string) => void;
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
    busyAccount,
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

    const handleLogin = (account: string | undefined) => {
        // Belum diatur (atau diatur untuk collection lain): buka pengaturan, bukan menebak.
        if (config === null || mismatch) {
            setOpenSettings(true);
            return;
        }
        onLogin(account);
    };

    // Satu tombol per akun; tanpa daftar akun (pengaturan lama atau belum ada) tetap satu tombol bawaan.
    const accounts = config?.accounts ?? [];
    const buttons: { label: string; account: string | undefined }[] =
        config !== null && accounts.length > 0
            ? accounts.map((a) => ({ label: a.name, account: a.name }))
            : [{ label: `Login ke ${envLabel}`, account: undefined }];

    const hint = config === null ? 'Belum diatur: klik Pengaturan login (sekali saja).' : '';

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                {buttons.map((b) => (
                    <Button
                        key={b.label}
                        variant="primary"
                        disabled={!loaded || busy !== null || postmanPath === null}
                        loading={busy === 'login' && busyAccount === (b.account ?? '')}
                        icon={<LogIn className="size-3.5" aria-hidden />}
                        onClick={() => handleLogin(b.account)}
                    >
                        {b.label}
                    </Button>
                ))}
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

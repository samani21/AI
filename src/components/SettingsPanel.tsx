import { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import type { BotConfig } from '@/lib/types';
import { Button } from './ui/Button';

interface FieldDef {
    key: keyof BotConfig;
    label: string;
    hint: string;
    secret?: boolean;
    placeholder?: string;
}

const GROUPS: { title: string; fields: FieldDef[] }[] = [
    {
        title: 'Folder repo',
        fields: [
            { key: 'repoBe', label: 'Repo backend', hint: 'Tujuan file BE dan koleksi Postman.' },
            { key: 'repoFe', label: 'Repo frontend', hint: 'Tujuan file FE dan sumber audit gaya.' },
        ],
    },
    {
        title: 'Alamat uji',
        fields: [
            { key: 'baseUrl', label: 'URL API backend', hint: 'Dipakai Newman sebagai variabel baseUrl.' },
            { key: 'feUrl', label: 'URL halaman FE', hint: 'Halaman yang dibuka Chrome saat uji FE.' },
        ],
    },
    {
        title: 'Token JWT',
        fields: [
            {
                key: 'tokenAdmin',
                label: 'Token admin',
                hint: 'Dipakai Newman dan login otomatis di Chrome.',
                secret: true,
                placeholder: 'eyJhbGciOi...',
            },
            {
                key: 'tokenPlayer',
                label: 'Token player',
                hint: 'Dipakai Newman untuk endpoint player.',
                secret: true,
                placeholder: 'eyJhbGciOi...',
            },
        ],
    },
];

interface Props {
    open: boolean;
    config: BotConfig;
    saving: boolean;
    onChange: (next: BotConfig) => void;
    onSave: () => void;
    onClose: () => void;
}

export function SettingsPanel({ open, config, saving, onChange, onSave, onClose }: Props) {
    const [revealSecrets, setRevealSecrets] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-40">
            <button aria-label="Tutup pengaturan" onClick={onClose} className="absolute inset-0 bg-ink/70" />
            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="settings-title"
                className="drawer-in absolute top-0 right-0 flex h-full w-full max-w-md flex-col border-l border-line bg-panel"
            >
                <div className="flex items-center justify-between border-b border-line px-6 py-4">
                    <h2 id="settings-title" className="text-base font-semibold">
                        Pengaturan
                    </h2>
                    <Button variant="ghost" aria-label="Tutup" onClick={onClose} icon={<X className="size-4" />} />
                </div>

                <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
                    {GROUPS.map((group) => (
                        <fieldset key={group.title} className="space-y-4">
                            <legend className="mb-1 text-xs font-semibold text-muted">{group.title}</legend>
                            {group.fields.map(({ key, label, hint, secret, placeholder }) => (
                                <div key={key}>
                                    <label htmlFor={`cfg-${key}`} className="mb-1 block text-sm font-medium">
                                        {label}
                                    </label>
                                    <div className="relative">
                                        <input
                                            id={`cfg-${key}`}
                                            type={secret && !revealSecrets ? 'password' : 'text'}
                                            autoComplete="off"
                                            spellCheck={false}
                                            value={config[key]}
                                            placeholder={placeholder}
                                            onChange={(e) => onChange({ ...config, [key]: e.target.value })}
                                            className="h-9 w-full rounded-md border border-line bg-ink px-3 font-mono text-xs text-fg placeholder:text-muted/50"
                                        />
                                    </div>
                                    <p className="mt-1 text-xs text-muted">{hint}</p>
                                </div>
                            ))}
                            {group.fields.some((f) => f.secret) && (
                                <Button
                                    variant="ghost"
                                    onClick={() => setRevealSecrets((v) => !v)}
                                    icon={revealSecrets ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                                >
                                    {revealSecrets ? 'Sembunyikan token' : 'Tampilkan token'}
                                </Button>
                            )}
                        </fieldset>
                    ))}
                </div>

                <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
                    <Button size="md" variant="ghost" onClick={onClose}>
                        Batal
                    </Button>
                    <Button size="md" variant="primary" loading={saving} onClick={onSave}>
                        Simpan pengaturan
                    </Button>
                </div>
            </aside>
        </div>
    );
}

'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PostmanHeader } from '@/lib/types';
import { PostmanHeadersEditor } from './PostmanHeadersEditor';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextArea, TextInput } from './ui/Field';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
const BODY_METHODS: readonly string[] = ['POST', 'PUT', 'PATCH'];

const SELECT =
    'h-12 w-full rounded-xl border border-line bg-ink/60 px-3.5 text-sm text-fg transition-colors hover:border-muted/50 focus:border-sun focus:ring-4 focus:ring-sun/20 focus:outline-none sm:h-10';

export interface NewRequestInput {
    name: string;
    method: string;
    url: string;
    raw: string;
    headers: PostmanHeader[];
}

interface Props {
    /** Nama folder tujuan untuk tampilan (mis. "01. Auth"). */
    folderLabel: string;
    /** Mengembalikan pesan error, atau null bila berhasil. */
    onSubmit: (input: NewRequestInput) => Promise<string | null>;
    onCancel: () => void;
}

export function PostmanAddRequest({ folderLabel, onSubmit, onCancel }: Props) {
    const [name, setName] = useState('');
    const [method, setMethod] = useState<string>('POST');
    const [url, setUrl] = useState('');
    const [raw, setRaw] = useState('');
    const [headers, setHeaders] = useState<PostmanHeader[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const hasBody = BODY_METHODS.includes(method);

    const patchHeader = (index: number, patch: Partial<PostmanHeader>) =>
        setHeaders((list) => list.map((h, i) => (i === index ? { ...h, ...patch } : h)));
    const addHeader = (header?: PostmanHeader) =>
        setHeaders((list) => [...list, header ?? { key: '', value: '', enabled: true }]);
    const removeHeader = (index: number) => setHeaders((list) => list.filter((_, i) => i !== index));

    const submit = async () => {
        const cleanName = name.trim();
        const cleanUrl = url.trim();
        if (cleanName === '') {
            setError('Nama request wajib diisi.');
            return;
        }
        if (cleanUrl === '') {
            setError('URL endpoint wajib diisi.');
            return;
        }
        setError(null);
        setSaving(true);
        const problem = await onSubmit({ name: cleanName, method, url: cleanUrl, raw: hasBody ? raw : '', headers });
        setSaving(false);
        if (problem !== null) setError(problem);
    };

    const actions = (
        <div className="flex flex-wrap items-center gap-2">
            <Button disabled={saving} onClick={onCancel}>
                Batal
            </Button>
            <Button
                variant="primary"
                loading={saving}
                icon={<Plus className="size-3.5" aria-hidden />}
                onClick={() => void submit()}
            >
                Tambah request
            </Button>
        </div>
    );

    return (
        <Card title={`Request baru di ${folderLabel}`} actions={actions}>
            <div className="space-y-4">
                <Field label="Nama request" htmlFor="add-request-name">
                    <TextInput
                        id="add-request-name"
                        value={name}
                        placeholder="mis. Login admin"
                        onChange={(e) => setName(e.target.value)}
                    />
                </Field>

                <Field label="Metode" htmlFor="add-request-method">
                    <select
                        id="add-request-method"
                        className={SELECT}
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                    >
                        {METHODS.map((m) => (
                            <option key={m} value={m}>
                                {m}
                            </option>
                        ))}
                    </select>
                </Field>

                <Field
                    label="URL endpoint"
                    htmlFor="add-request-url"
                    hint="Boleh diawali variabel env, mis. {{base_url}}/api/v1/auth/login."
                >
                    <TextInput
                        id="add-request-url"
                        className="font-mono text-xs"
                        value={url}
                        placeholder="{{base_url}}/api/v1/..."
                        onChange={(e) => setUrl(e.target.value)}
                    />
                </Field>

                <div className="space-y-2">
                    <div className="text-sm font-medium text-fg">Header</div>
                    <PostmanHeadersEditor
                        headers={headers}
                        onPatch={patchHeader}
                        onAdd={addHeader}
                        onRemove={removeHeader}
                        hint="Opsional. Content-Type: application/json ditambahkan otomatis untuk POST, PUT, dan PATCH, kecuali Anda menulis Content-Type sendiri."
                    />
                </div>

                {hasBody && (
                    <Field
                        label="Body JSON"
                        htmlFor="add-request-body"
                        hint="Opsional. Bisa diubah lagi lewat detail endpoint setelah request dibuat."
                    >
                        <TextArea
                            id="add-request-body"
                            className="min-h-32"
                            value={raw}
                            placeholder={'{\n  "email": "{{email}}"\n}'}
                            onChange={(e) => setRaw(e.target.value)}
                        />
                    </Field>
                )}

                {error !== null && (
                    <p role="alert" className="text-xs text-fail">
                        {error}
                    </p>
                )}
            </div>
        </Card>
    );
}

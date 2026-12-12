'use client';

import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextInput } from './ui/Field';

interface Props {
    /** Nama induk untuk tampilan (mis. "01. Auth" atau "akar collection"). */
    parentLabel: string;
    /** Mengembalikan pesan error, atau null bila berhasil. */
    onSubmit: (name: string) => Promise<string | null>;
    onCancel: () => void;
}

export function PostmanAddFolder({ parentLabel, onSubmit, onCancel }: Props) {
    const [name, setName] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const submit = async () => {
        const clean = name.trim();
        if (clean === '') {
            setError('Nama folder wajib diisi.');
            return;
        }
        setError(null);
        setSaving(true);
        const problem = await onSubmit(clean);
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
                icon={<FolderPlus className="size-3.5" aria-hidden />}
                onClick={() => void submit()}
            >
                Tambah folder
            </Button>
        </div>
    );

    return (
        <Card title={`Folder baru di ${parentLabel}`} actions={actions}>
            <div className="space-y-4">
                <Field
                    label="Nama folder"
                    htmlFor="add-folder-name"
                    hint="Ditulis di akhir daftar. Folder tingkat atas tidak diberi nomor otomatis; tulis sendiri bila perlu, mis. 36. Laporan."
                >
                    <TextInput
                        id="add-folder-name"
                        value={name}
                        placeholder="mis. Laporan"
                        onChange={(e) => setName(e.target.value)}
                    />
                </Field>

                {error !== null && (
                    <p role="alert" className="text-xs text-fail">
                        {error}
                    </p>
                )}
            </div>
        </Card>
    );
}

'use client';

import { useState, type FormEvent } from 'react';
import { LockOpen } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, TextInput } from '@/components/ui/Field';

interface Props {
    busy: boolean;
    /** Mengembalikan pesan error, atau '' bila berhasil. */
    onLogin: (username: string, password: string) => Promise<string>;
}

export function EditorLogin({ busy, onLogin }: Props) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');
        const message = await onLogin(username, password);
        if (message) {
            setError(message);
            setPassword('');
        }
    };

    return (
        <Card title="Buka kunci editor">
            <form onSubmit={(e) => void submit(e)} className="space-y-4">
                <p className="text-sm leading-relaxed text-muted">
                    Editor bisa membaca dan mengubah berkas repo, termasuk .env. Masuk dengan akun editor, yang berbeda dari
                    login bot.
                </p>
                <Field label="Username editor" htmlFor="editor-username">
                    <TextInput
                        id="editor-username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                    />
                </Field>
                <Field label="Password editor" htmlFor="editor-password">
                    <TextInput
                        id="editor-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </Field>
                {error && (
                    <p role="alert" className="text-sm text-fail">
                        {error}
                    </p>
                )}
                <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={busy}
                    disabled={!username || !password}
                    icon={<LockOpen className="size-4" aria-hidden />}
                    className="w-full sm:w-auto"
                >
                    Buka editor
                </Button>
            </form>
        </Card>
    );
}

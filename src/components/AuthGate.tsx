'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AUTH_HEADER } from '@/lib/auth';
import { AUTH_EXPIRED_EVENT, clearToken, installFetchAuth, readToken, writeToken } from '@/lib/authClient';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextInput } from './ui/Field';

type Phase = 'checking' | 'locked' | 'open';

interface AuthResponse {
    success: boolean;
    message?: string;
    token?: string;
}

/** Hasil pengecekan sesi tersimpan: 'open' bila token masih sah, selain itu 'locked'. */
async function checkSession(): Promise<Phase> {
    const token = readToken();
    if (!token) return 'locked';
    try {
        const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', [AUTH_HEADER]: token },
            body: JSON.stringify({ action: 'check' }),
        });
        const data = (await res.json()) as AuthResponse;
        if (data.success) return 'open';
        clearToken();
        return 'locked';
    } catch {
        return 'locked';
    }
}

/** Menahan seluruh halaman sampai login. Token di sessionStorage: refresh aman, tutup tab minta login lagi. */
export function AuthGate({ children }: { children: ReactNode }) {
    const [phase, setPhase] = useState<Phase>('checking');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        installFetchAuth();
        let cancelled = false;
        const lock = () => setPhase('locked');
        window.addEventListener(AUTH_EXPIRED_EVENT, lock);

        void checkSession().then((next) => {
            if (!cancelled) setPhase(next);
        });

        return () => {
            cancelled = true;
            window.removeEventListener(AUTH_EXPIRED_EVENT, lock);
        };
    }, []);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'login', username, password }),
            });
            const data = (await res.json()) as AuthResponse;
            if (data.success && data.token) {
                writeToken(data.token);
                setPassword('');
                setPhase('open');
            } else {
                setError(data.message ?? 'Login gagal.');
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Tidak bisa menghubungi server.');
        } finally {
            setBusy(false);
        }
    };

    if (phase === 'open') return <>{children}</>;

    if (phase === 'checking') {
        return <div className="grid min-h-dvh place-items-center text-sm text-muted">Memuat...</div>;
    }

    return (
        <div className="grid min-h-dvh place-items-center px-4 py-8">
            <Card title="Masuk" className="w-full max-w-sm">
                <form onSubmit={submit} className="space-y-4">
                    <Field label="Username" htmlFor="auth-username">
                        <TextInput
                            id="auth-username"
                            autoComplete="username"
                            autoFocus
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                        />
                    </Field>
                    <Field label="Password" htmlFor="auth-password">
                        <TextInput
                            id="auth-password"
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </Field>
                    {error && (
                        <p role="alert" className="text-xs text-fail">
                            {error}
                        </p>
                    )}
                    <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        loading={busy}
                        disabled={!username || !password}
                        className="w-full"
                    >
                        Masuk
                    </Button>
                </form>
            </Card>
        </div>
    );
}

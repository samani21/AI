'use client';

import { useState, type FormEvent } from 'react';
import type { DbConnection, DbConnectionInput } from '@/lib/types';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, TextInput } from './ui/Field';

const DEFAULT_MYSQL_PATH = 'C:\\Server\\bin\\mysql\\bin\\mysql.exe';

interface Props {
    /** Koneksi yang diubah; kosong = koneksi baru. */
    initial?: DbConnection;
    busy: boolean;
    onSave: (input: DbConnectionInput) => Promise<boolean>;
    onCancel?: () => void;
}

export function DatabaseConnectionForm({ initial, busy, onSave, onCancel }: Props) {
    const [name, setName] = useState(initial?.name ?? '');
    const [database, setDatabase] = useState(initial?.database ?? '');
    const [host, setHost] = useState(initial?.host ?? '127.0.0.1');
    const [port, setPort] = useState(String(initial?.port ?? 3306));
    const [user, setUser] = useState(initial?.user ?? 'root');
    const [password, setPassword] = useState('');
    const [clearPassword, setClearPassword] = useState(false);
    const [mysqlPath, setMysqlPath] = useState(initial?.mysqlPath ?? DEFAULT_MYSQL_PATH);

    const hasPassword = initial?.hasPassword ?? false;
    const passwordHint = clearPassword
        ? 'Kata sandi tersimpan akan dihapus saat disimpan.'
        : hasPassword
            ? 'Kata sandi tersimpan. Kosongkan untuk mempertahankan, ketik untuk mengganti.'
            : 'Boleh kosong (tanpa kata sandi). Disimpan di komputer ini, tidak dikirim ke browser.';

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        await onSave({
            id: initial?.id,
            name,
            database,
            host,
            port: Number(port),
            user,
            mysqlPath,
            password,
            clearPassword,
        });
    };

    return (
        <Card title={initial ? `Ubah koneksi: ${initial.name}` : 'Database baru'}>
            <form
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
                onSubmit={(e) => {
                    void submit(e);
                }}
            >
                <Field label="Nama database" htmlFor="db-database">
                    <TextInput
                        id="db-database"
                        value={database}
                        placeholder="db_usahaku"
                        onChange={(e) => setDatabase(e.target.value)}
                    />
                </Field>
                <Field label="Nama tab" htmlFor="db-name" hint="Kosong = sama dengan nama database.">
                    <TextInput id="db-name" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field label="Host" htmlFor="db-host">
                    <TextInput id="db-host" value={host} onChange={(e) => setHost(e.target.value)} />
                </Field>
                <Field label="Port" htmlFor="db-port">
                    <TextInput id="db-port" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value)} />
                </Field>
                <Field label="Pengguna" htmlFor="db-user">
                    <TextInput id="db-user" value={user} onChange={(e) => setUser(e.target.value)} />
                </Field>
                <Field label="Kata sandi" htmlFor="db-password" hint={passwordHint}>
                    <div className="flex gap-2">
                        <TextInput
                            id="db-password"
                            type="password"
                            autoComplete="new-password"
                            value={password}
                            disabled={clearPassword}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                        {hasPassword && (
                            <Button
                                size="md"
                                onClick={() => {
                                    setClearPassword(!clearPassword);
                                    setPassword('');
                                }}
                            >
                                {clearPassword ? 'Batal hapus' : 'Hapus'}
                            </Button>
                        )}
                    </div>
                </Field>
                <div className="md:col-span-2">
                    <Field label="Path mysql.exe" htmlFor="db-mysql" hint="Path absolut ke mysql.exe di komputer ini.">
                        <TextInput id="db-mysql" value={mysqlPath} onChange={(e) => setMysqlPath(e.target.value)} />
                    </Field>
                </div>
                <div className="flex gap-2 md:col-span-2">
                    <Button type="submit" variant="primary" size="md" loading={busy}>
                        Simpan dan muat struktur
                    </Button>
                    {onCancel && (
                        <Button size="md" disabled={busy} onClick={onCancel}>
                            Batal
                        </Button>
                    )}
                </div>
            </form>
        </Card>
    );
}
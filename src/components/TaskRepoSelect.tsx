'use client';

import type { RepoConfig } from '@/lib/types';
import { Field } from './ui/Field';

interface Props {
    repos: RepoConfig[];
    value: string;
    disabled?: boolean;
    onChange: (repoId: string) => void;
}

/** Pilihan repo untuk tugas. Tidak tampil bila project hanya punya satu repo. */
export function TaskRepoSelect({ repos, value, disabled = false, onChange }: Props) {
    if (repos.length < 2) return null;

    return (
        <div className="card-surface rounded-2xl p-4">
            <Field
                label="Repo untuk tugas"
                htmlFor="task-repo"
                hint="Tugas disimpan di berkas tasks.json di akar repo yang dipilih, jadi ikut git pull dan push."
            >
                <select
                    id="task-repo"
                    value={value}
                    disabled={disabled}
                    className="h-11 w-full min-w-0 rounded-xl border border-line bg-ink/70 px-3 text-base text-fg focus:border-sun/60 focus:outline-none sm:h-10 sm:text-sm"
                    onChange={(e) => onChange(e.target.value)}
                >
                    {repos.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name} ({r.id})
                        </option>
                    ))}
                </select>
            </Field>
        </div>
    );
}

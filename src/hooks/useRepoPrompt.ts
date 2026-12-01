'use client';

import { useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import type { RepoPromptResponse } from '@/lib/types';

export const requestRepoPrompt = (repoId: string, write: boolean) =>
    postJson<RepoPromptResponse>('/api/repo-prompt', { repoId, write });

export function useRepoPrompt() {
    const [busy, setBusy] = useState<'preview' | 'write' | null>(null);
    const [result, setResult] = useState<RepoPromptResponse | null>(null);
    const [error, setError] = useState('');

    const run = async (repoId: string, write: boolean) => {
        setBusy(write ? 'write' : 'preview');
        setError('');
        try {
            const res = await requestRepoPrompt(repoId, write);
            if (!res.success) {
                setResult(null);
                setError(res.message ?? 'Gagal membuat prompt repo.');
                return;
            }
            setResult(res);
        } catch (err) {
            setResult(null);
            setError(errorMessage(err, 'Gagal membuat prompt repo.'));
        } finally {
            setBusy(null);
        }
    };

    return { busy, result, error, run };
}
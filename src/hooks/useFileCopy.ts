'use client';

import { useMemo, useState } from 'react';
import { postJson } from '@/lib/client';
import { errorMessage } from '@/lib/errorMessage';
import {
    formatAllForChat,
    formatFileForChat,
    isCopyable,
    parseFileRequest,
    type ReadFileItem,
    type ReadFilesResponse,
} from '@/lib/fileRequest';
import type { RepoConfig } from '@/lib/types';

export interface Notice {
    variant: 'success' | 'error';
    message: string;
}

export function useFileCopy(repos: RepoConfig[], tabId: string) {
    const [text, setText] = useState('');
    const [chosenRepo, setChosenRepo] = useState('');
    const [files, setFiles] = useState<ReadFileItem[]>([]);
    const [readTag, setReadTag] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);
    const [copied, setCopied] = useState('');

    const repoId = repos.some((r) => r.id === chosenRepo) ? chosenRepo : (repos[0]?.id ?? '');
    const request = useMemo(() => parseFileRequest(text), [text]);
    const readyCount = files.filter(isCopyable).length;

    const read = async () => {
        if (!repoId || request.paths.length === 0) return;
        setBusy(true);
        setNotice(null);
        setCopied('');
        try {
            const res = await postJson<ReadFilesResponse>('/api/read-files', { repoId, tabId, paths: request.paths });
            if (!res.success || !res.files) {
                setFiles([]);
                setNotice({ variant: 'error', message: res.message ?? 'Gagal membaca berkas.' });
                return;
            }
            setFiles(res.files);
            setReadTag(repoId);
        } catch (err: unknown) {
            setFiles([]);
            setNotice({ variant: 'error', message: errorMessage(err, 'Gagal membaca berkas.') });
        } finally {
            setBusy(false);
        }
    };

    const clear = () => {
        setText('');
        setFiles([]);
        setCopied('');
        setNotice(null);
    };

    const copyText = async (value: string, label: string, key: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(key);
            setNotice({ variant: 'success', message: `${label} disalin.` });
        } catch (err: unknown) {
            setNotice({ variant: 'error', message: errorMessage(err, 'Gagal menyalin ke clipboard.') });
        }
    };

    const copyOne = (file: ReadFileItem) => {
        if (file.content === undefined) return;
        void copyText(formatFileForChat(readTag, file.path, file.content), file.path, file.path);
    };

    const copyAll = () => {
        if (readyCount === 0) return;
        void copyText(formatAllForChat(readTag, files), `${readyCount} berkas`, '*');
    };

    return {
        text,
        repoId,
        request,
        files,
        readTag,
        readyCount,
        busy,
        notice,
        copied,
        setText,
        setRepoId: setChosenRepo,
        read,
        clear,
        copyOne,
        copyAll,
    };
}

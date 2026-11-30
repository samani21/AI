'use client';

import { FolderOpen } from 'lucide-react';
import { savePostmanPath } from '@/lib/postmanStorage';
import { Button } from './ui/Button';

const DEFAULT_PATH = 'postman/Media Pixel.postman_collection.json';

export function PostmanPathForm({ currentPath }: { currentPath: string | null }) {
    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get('path') ?? '').trim();
        if (value) savePostmanPath(value);
    };

    return (
        <form
            key={currentPath ?? ''}
            onSubmit={handleSubmit}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-panel p-4"
        >
            <label className="min-w-64 flex-1 text-xs text-muted">
                Path koleksi di repo BE
                <input
                    name="path"
                    defaultValue={currentPath ?? DEFAULT_PATH}
                    spellCheck={false}
                    className="mt-1 w-full rounded-md border border-line bg-ink px-2 py-1.5 font-mono text-xs text-fg focus:border-sun/60 focus:outline-none"
                />
            </label>
            <Button type="submit" icon={<FolderOpen className="size-3.5" aria-hidden />}>
                Buka
            </Button>
        </form>
    );
}
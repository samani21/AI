import type { MouseEvent } from 'react';
import { Loader2, Play } from 'lucide-react';

interface Props {
    label: string;
    loading: boolean;
    disabled: boolean;
    title?: string;
    onClick: () => void;
}

export function PostmanPlayButton({ label, loading, disabled, title, onClick }: Props) {
    const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
        // Tombol ada di dalam <summary>: jangan ikut membuka/menutup <details>.
        e.preventDefault();
        e.stopPropagation();
        onClick();
    };

    return (
        <button
            type="button"
            aria-label={label}
            title={title ?? label}
            disabled={disabled || loading}
            onClick={handleClick}
            className="flex shrink-0 items-center gap-1 rounded-md border border-line px-2 py-0.5 text-[11px] text-muted hover:border-sun/60 hover:text-fg disabled:cursor-not-allowed disabled:opacity-50"
        >
            {loading ? (
                <Loader2 className="size-3 animate-spin text-sun" aria-hidden />
            ) : (
                <Play className="size-3 text-pass" aria-hidden />
            )}
            Play
        </button>
    );
}
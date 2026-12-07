import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const VARIANTS = {
    primary: 'btn-primary font-semibold text-ink',
    secondary: 'border border-line bg-raised/80 text-fg shadow-sm hover:border-sun/50 hover:bg-raised',
    ghost: 'text-muted hover:bg-raised hover:text-fg',
    danger: 'border border-fail/40 bg-fail/10 text-fail hover:bg-fail/20',
} as const;

/** Di layar kecil tombol lebih tinggi (sasaran sentuh nyaman), di desktop kembali ringkas. */
const SIZES = {
    sm: 'h-9 px-3.5 text-xs sm:h-8 sm:px-3',
    md: 'h-11 px-4 text-sm sm:h-10',
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: keyof typeof VARIANTS;
    size?: keyof typeof SIZES;
    loading?: boolean;
    icon?: ReactNode;
}

export function Button({
    variant = 'secondary',
    size = 'sm',
    loading = false,
    icon,
    className = '',
    children,
    disabled,
    type = 'button',
    ...rest
}: ButtonProps) {
    return (
        <button
            {...rest}
            type={type}
            disabled={disabled || loading}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-all enabled:active:scale-[0.97] disabled:cursor-not-allowed ${
                loading ? 'disabled:cursor-progress' : 'disabled:opacity-40'
            } ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
        >
            {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : icon}
            {children}
        </button>
    );
}

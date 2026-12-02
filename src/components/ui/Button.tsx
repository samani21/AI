import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const VARIANTS = {
    primary: 'btn-primary font-semibold text-ink',
    secondary: 'border border-line bg-raised text-fg hover:border-sun/50',
    ghost: 'text-muted hover:bg-raised hover:text-fg',
    danger: 'border border-fail/40 bg-fail/10 text-fail hover:bg-fail/20',
} as const;

const SIZES = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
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
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all enabled:active:scale-[0.97] disabled:cursor-not-allowed ${
                loading ? 'disabled:cursor-progress' : 'disabled:opacity-40'
            } ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
        >
            {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : icon}
            {children}
        </button>
    );
}

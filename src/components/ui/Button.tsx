import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const VARIANTS = {
    primary: 'bg-sun font-semibold text-ink hover:bg-sun/90',
    secondary: 'border border-line bg-raised text-fg hover:border-muted/60',
    ghost: 'text-muted hover:bg-raised hover:text-fg',
    danger: 'border border-fail/40 bg-fail/10 text-fail hover:bg-fail/20',
} as const;

const SIZES = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-9 px-4 text-sm',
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
            className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed ${loading ? 'disabled:cursor-progress' : 'disabled:opacity-40'
                } ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
        >
            {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : icon}
            {children}
        </button>
    );
}

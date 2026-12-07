import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';

const BASE =
    'w-full rounded-lg border border-line bg-ink/60 px-3 text-sm text-fg shadow-sm placeholder:text-muted/60 transition-all hover:border-muted/50 focus:border-sun/60 focus:bg-ink/80 focus:ring-4 focus:ring-sun/15 focus:outline-none';

interface FieldProps {
    label: string;
    htmlFor: string;
    hint?: string;
    children: ReactNode;
}

export function Field({ label, htmlFor, hint, children }: FieldProps) {
    return (
        <div className="min-w-0">
            <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
                {label}
            </label>
            {children}
            {hint && <p className="mt-1.5 text-xs leading-relaxed text-muted">{hint}</p>}
        </div>
    );
}

/** Tinggi isian 44px di layar kecil (sasaran sentuh), 40px di desktop. */
export function TextInput({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
    return <input autoComplete="off" spellCheck={false} {...rest} className={`h-11 sm:h-10 ${BASE} ${className}`} />;
}

export function TextArea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return (
        <textarea
            autoComplete="off"
            spellCheck={false}
            {...rest}
            className={`py-2.5 font-mono text-xs leading-relaxed ${BASE} ${className}`}
        />
    );
}

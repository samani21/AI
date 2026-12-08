'use client';

import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { ClipboardPaste, Copy, Highlighter } from 'lucide-react';
import type { ToastVariant } from '@/components/Toast';
import { Button } from '@/components/ui/Button';

const INDENT = '    ';
/** Ukuran dan tinggi baris sama di nomor baris dan isian supaya selalu sejajar. Di bawah 640px 16px (iOS tidak zoom). */
const TEXT = 'font-mono text-base leading-6 sm:text-[13px] sm:leading-5';

interface Props {
    value: string;
    label: string;
    onChange: (value: string) => void;
    onSave: () => void;
    onNotice: (message: string, variant?: ToastVariant) => void;
}

/** Tombol tidak mengambil fokus dari area kode, jadi keyboard HP tetap terbuka dan blok teks tidak hilang. */
const keepFocus = (e: MouseEvent<HTMLButtonElement>) => e.preventDefault();

/** Editor teks dengan nomor baris, tombol Blok semua, Salin, Tempel, dan shortcut keyboard bawaan browser. */
export function CodeEditor({ value, label, onChange, onSave, onNotice }: Props) {
    const area = useRef<HTMLTextAreaElement | null>(null);
    const gutter = useRef<HTMLDivElement | null>(null);
    const count = value.split('\n').length;
    const numbers = Array.from({ length: count }, (_, i) => i + 1).join('\n');

    const insertAt = (text: string, start: number, end: number) => {
        const el = area.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(start, end);
        // execCommand menjaga riwayat undo (Ctrl+Z); cadangan manual bila browser menolak.
        if (document.execCommand('insertText', false, text)) return;
        onChange(value.slice(0, start) + text + value.slice(end));
        requestAnimationFrame(() => el.setSelectionRange(start + text.length, start + text.length));
    };

    const selectAll = () => {
        const el = area.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(0, el.value.length);
    };

    /** Cara lama untuk halaman tanpa HTTPS, tempat clipboard API tidak tersedia. */
    const copyFallback = (el: HTMLTextAreaElement, start: number, end: number): boolean => {
        const prevStart = el.selectionStart;
        const prevEnd = el.selectionEnd;
        el.focus();
        el.setSelectionRange(start, end);
        let done = false;
        try {
            done = document.execCommand('copy');
        } catch {
            done = false;
        }
        el.setSelectionRange(prevStart, prevEnd);
        return done;
    };

    const copy = async () => {
        const el = area.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const hasSelection = end > start;
        const from = hasSelection ? start : 0;
        const to = hasSelection ? end : el.value.length;
        const text = el.value.slice(from, to);
        if (!text) {
            onNotice('Tidak ada teks untuk disalin.', 'error');
            return;
        }
        const message = hasSelection ? 'Teks yang diblok disalin.' : 'Semua isi disalin.';
        if (window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                onNotice(message);
                return;
            } catch {
                /* clipboard ditolak: coba cara lama di bawah */
            }
        }
        if (copyFallback(el, from, to)) onNotice(message);
        else onNotice('Gagal menyalin. Blok teks lalu salin lewat menu browser.', 'error');
    };

    const paste = async () => {
        const el = area.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        let text = '';
        try {
            if (!window.isSecureContext) throw new Error('Halaman tidak memakai HTTPS');
            text = await navigator.clipboard.readText();
        } catch {
            onNotice('Browser menolak membaca clipboard. Tekan lama di area kode lalu pilih Tempel.', 'error');
            return;
        }
        if (!text) {
            onNotice('Clipboard kosong.', 'error');
            return;
        }
        insertAt(text.replace(/\r\n?/g, '\n'), start, end);
        onNotice('Teks ditempel.');
    };

    const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
            e.preventDefault();
            onSave();
            return;
        }
        if (e.key === 'Tab' && !mod && !e.altKey && !e.shiftKey) {
            e.preventDefault();
            insertAt(INDENT, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
            return;
        }
        if (e.key === 'Escape') e.currentTarget.blur();
    };

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col gap-2">
            <div role="toolbar" aria-label="Aksi kode" className="flex flex-wrap gap-2">
                <Button
                    size="sm"
                    icon={<Highlighter className="size-3.5" aria-hidden />}
                    onMouseDown={keepFocus}
                    onClick={selectAll}
                >
                    Blok semua
                </Button>
                <Button
                    size="sm"
                    icon={<Copy className="size-3.5" aria-hidden />}
                    onMouseDown={keepFocus}
                    onClick={() => void copy()}
                >
                    Salin
                </Button>
                <Button
                    size="sm"
                    icon={<ClipboardPaste className="size-3.5" aria-hidden />}
                    onMouseDown={keepFocus}
                    onClick={() => void paste()}
                >
                    Tempel
                </Button>
            </div>
            <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-ink/60 transition-colors focus-within:border-sun">
                <div ref={gutter} aria-hidden className="shrink-0 overflow-hidden border-r border-line bg-panel/60 select-none">
                    <pre className={`${TEXT} m-0 px-3 pt-3 pb-12 text-right text-muted/70`}>{numbers}</pre>
                </div>
                <textarea
                    ref={area}
                    aria-label={label}
                    value={value}
                    wrap="off"
                    spellCheck={false}
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={onKeyDown}
                    onScroll={(e) => {
                        if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
                    }}
                    style={{ tabSize: 4 }}
                    className={`${TEXT} min-w-0 flex-1 resize-none overflow-auto bg-transparent p-3 whitespace-pre text-fg outline-none`}
                />
            </div>
        </div>
    );
}

'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'dark' | 'light';

const STORAGE_KEY = 'bot-theme';

function subscribe(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
}

const getSnapshot = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
const getServerSnapshot = (): Theme => 'dark';

/** Tombol ganti tema gelap/terang. Pilihan disimpan di localStorage dan dipasang lebih awal oleh skrip di layout. */
export function ThemeToggle() {
    const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const label = next === 'light' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap';

    const toggle = () => {
        document.documentElement.dataset.theme = next;
        try {
            window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // Penyimpanan ditolak (mode privat): tema tetap berganti untuk sesi ini.
        }
    };

    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={toggle}
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-raised text-fg transition-all hover:border-sun/50 hover:text-sun active:scale-95"
        >
            {theme === 'dark' ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
        </button>
    );
}

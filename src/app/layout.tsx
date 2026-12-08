import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { AuthGate } from '@/components/AuthGate';
import { UjiRunner } from '@/components/UjiRunner';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});
const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AI Bot Pribadi — Orkestrator',
  description: 'Terapkan jawaban Claude ke repo project apa pun, jalankan pengujian, dan catat hasilnya.',
};

/** Lebar mengikuti perangkat dan warna bilah browser mobile mengikuti tema sistem. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0b0e17' },
    { media: '(prefers-color-scheme: light)', color: '#f4f5fb' },
  ],
};

/** Dijalankan sebelum halaman tergambar agar tema tersimpan langsung terpasang (tanpa kedipan). Default gelap. */
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('bot-theme');document.documentElement.dataset.theme=t==='light'?'light':'dark';}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrains.variable} ${jakarta.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <AuthGate>
          {children}
          <UjiRunner />
        </AuthGate>
      </body>
    </html>
  );
}

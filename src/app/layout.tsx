import type { Metadata } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono, Silkscreen } from 'next/font/google';
import './globals.css';

const plex = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex',
  display: 'swap',
});
const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});
const silkscreen = Silkscreen({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-silkscreen',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Media Pixel — Orkestrator Bot',
  description: 'Terapkan jawaban Claude ke repo, jalankan pengujian, dan catat hasilnya.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plex.variable} ${jetbrains.variable} ${silkscreen.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

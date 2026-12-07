import { BotCommandCenter } from '@/components/BotCommandCenter';

/**
 * Sengaja: AuthGate di layout tidak menampilkan halaman sebelum login, jadi segmen ini
 * "dropped from rendering" saat pemeriksaan navigasi instan Next.js (mode dev).
 */
export const instant = false;

export default function Page() {
  return <BotCommandCenter />;
}

import { SalinView } from '@/components/SalinView';

/** AuthGate di layout menahan halaman sebelum login, jadi pemeriksaan navigasi instan Next.js (mode dev) dilewati. */
export const instant = false;

export default function Page() {
    return <SalinView />;
}

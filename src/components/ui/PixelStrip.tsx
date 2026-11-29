export type PixelState = 'pass' | 'fail' | 'pending';

const CLASSES: Record<PixelState, string> = {
    pass: 'bg-pass',
    fail: 'bg-fail',
    pending: 'border border-line bg-transparent',
};

/** Satu piksel = satu uji. Terisi hijau (lulus), merah (gagal), atau kosong (belum dicek). */
export function PixelStrip({ states, label }: { states: PixelState[]; label: string }) {
    if (states.length === 0) return null;
    return (
        <div role="img" aria-label={label} className="flex flex-wrap gap-[3px]">
            {states.map((state, i) => (
                <span key={i} className={`size-2.5 ${CLASSES[state]}`} />
            ))}
        </div>
    );
}

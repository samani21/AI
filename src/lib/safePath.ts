import path from 'path';

/** Resolve relPath di dalam baseDir; lempar error jika keluar dari baseDir (../ dsb). */
export function resolveInside(baseDir: string, relPath: string): string {
    const base = path.resolve(baseDir);
    const full = path.resolve(base, relPath);
    if (full !== base && !full.startsWith(base + path.sep)) {
        throw new Error(`Path di luar repo ditolak: ${relPath}`);
    }
    return full;
}

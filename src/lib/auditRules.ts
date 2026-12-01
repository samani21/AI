export interface AuditRule {
    id: string;
    label: string;
    /** Sengaja tanpa flag /g agar .test() tidak menyimpan state. */
    regex: RegExp;
    excludeFiles?: string[];
    /** 'gaya' = khusus gaya Media Pixel, 'umum' = project apa pun (TS), 'php' = PHP/Laravel. */
    group: 'gaya' | 'umum' | 'php';
    /** Ekstensi file yang diperiksa; bawaan .ts dan .tsx. */
    extensions?: string[];
}

export const DEFAULT_AUDIT_EXTENSIONS = ['.ts', '.tsx'];

export const AUDIT_RULES: AuditRule[] = [
    {
        id: 'rule-1',
        group: 'gaya',
        label: 'Animasi/kelas terlarang (animate-in, fade-in, backdrop-blur, uppercase, tracking-wide, text-[10/11px])',
        regex: /animate-in|fade-in|slide-in-from|zoom-in|backdrop-blur|\buppercase\b|tracking-wide|text-\[10px\]|text-\[11px\]/,
    },
    {
        id: 'rule-2',
        group: 'gaya',
        label: 'Gradien/skala/pulse terlarang (animate-pulse, rounded-[2rem], bg-gradient, from-, to-, scale)',
        regex: /animate-pulse|rounded-\[2rem\]|bg-gradient|from-|to-|group-hover:opacity|hover:scale|active:scale/,
    },
    {
        id: 'rule-3',
        group: 'gaya',
        label: 'Palet warna di luar token (shadow/bg/text/border blue, cyan, purple, yellow, red, green, dll.)',
        regex: /shadow-(emerald|sky|amber|rose|blue|red|green|indigo|purple)|(bg|text|border)-(blue|cyan|fuchsia|purple|yellow|indigo|pink|orange|red|green)-/,
        excludeFiles: ['frames.ts'],
    },
    {
        id: 'rule-4',
        group: 'umum',
        label: 'Tipe any eksplisit (: any, as any, <any>)',
        regex: /:\s*any\b|\bas\s+any\b|<any>/,
    },
    {
        id: 'rule-5',
        group: 'php',
        label: 'Sisa debug PHP (dd, dump, var_dump, print_r, ray)',
        regex: /(?<![>:\w$])(?:dd|dump|var_dump|print_r|ray)\s*\(/,
        extensions: ['.php'],
    },
    {
        id: 'rule-6',
        group: 'php',
        label: 'SQL mentah yang memuat variabel (rawan SQL injection, bisa false positive)',
        regex: /(?:DB::(?:raw|statement|select|unprepared)|whereRaw|selectRaw|orderByRaw|havingRaw|groupByRaw)\s*\([^)]*\$/,
        extensions: ['.php'],
    },
    {
        id: 'rule-7',
        group: 'php',
        label: 'Fungsi berbahaya PHP (eval, exec, shell_exec, system, passthru, proc_open, popen)',
        regex: /(?<![>:\w$])(?:eval|exec|shell_exec|system|passthru|proc_open|popen)\s*\(/,
        extensions: ['.php'],
    },
];

export const AUDIT_RULE_IDS: string[] = AUDIT_RULES.map((r) => r.id);
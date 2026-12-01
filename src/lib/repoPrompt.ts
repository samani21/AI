// Murni (tanpa fs): menyusun teks prompt per repo.
import { joinChunks, splitChunks } from './promptDoc';
import type { RepoConfig, RepoFileSymbols, RepoRole, RepoStack, RepoSymbolScan } from './types';

export interface PromptContext {
    project: string;
    repo: RepoConfig;
    scan: RepoSymbolScan | null;
    /** Format YYYY-MM-DD. */
    date: string;
}

const ROLE_TITLE: Record<RepoRole, string> = { backend: 'BACKEND', frontend: 'FRONTEND', other: 'REPO' };
const ROLE_ENGINEER: Record<RepoRole, string> = {
    backend: 'senior backend engineer',
    frontend: 'senior frontend engineer',
    other: 'senior software engineer',
};
const STACK_LABEL: Record<RepoStack, string> = {
    node: 'Node.js / TypeScript',
    laravel: 'Laravel (PHP)',
    php: 'PHP (Composer)',
    other: 'Lainnya',
};

const COMMON_RULES = [
    'Satu file per blok kode, path di atasnya, kode lengkap siap salin (tanpa "sisanya sama").',
    'Jangan ubah kontrak, endpoint, skema data, atau nama yang dipakai repo lain tanpa konfirmasi. Jangan menebak maksud fitur: tulis asumsi atau tanya satu pertanyaan.',
    'Sebelum mengubah file yang tidak ada di chat, minta dulu kodenya. Daftar file di bagian 8 hanyalah peta, bukan isi file.',
    'Jangan minta atau ulang nilai rahasia (isi .env, token, kunci, kata sandi). Bila saya tempel, ingatkan untuk rotasi.',
    'Temuan bug atau risiko keamanan ditulis terpisah dari fitur yang diminta. Perubahan perilaku tidak boleh diam-diam.',
    'Pertahankan perilaku lama kecuali saya minta ubah.',
];

const STACK_RULES: Record<RepoStack, string[]> = {
    node: [
        'TypeScript strict, tanpa `any`. Error ditangkap sebagai `unknown`.',
        'Ikuti gaya kode yang sudah ada (indentasi, kutip, titik koma).',
        'Dependensi baru disebut dulu, jangan dipasang diam-diam.',
    ],
    laravel: [
        'Validasi input lewat Form Request, bukan di dalam controller.',
        'Query lewat Eloquent atau query builder dengan binding. Jangan menyambung variabel ke SQL mentah.',
        'Otorisasi lewat Policy atau Gate di server, jangan hanya mengandalkan tampilan.',
        'Perubahan skema = migrasi BARU. Jangan mengedit migrasi lama yang sudah dijalankan.',
        'Nilai dari `.env` dibaca lewat `config()`, bukan `env()` di luar folder config.',
        'Jangan meninggalkan `dd()`, `dump()`, atau `var_dump()` di kode.',
    ],
    php: [
        'Ikuti PSR-12. Gunakan prepared statement untuk query.',
        'Jangan memakai `eval`, `exec`, atau `shell_exec` dengan input pengguna.',
        'Dependensi baru lewat Composer disebut dulu.',
    ],
    other: [],
};

const lines = (...list: string[]): string => list.join('\n');
const numbered = (list: string[]): string => list.map((t, i) => `${i + 1}. ${t}`).join('\n');

/** Kelompokkan file per folder (urut abjad); file di akar repo masuk "(akar repo)". */
function groupByDir(files: RepoFileSymbols[]): [string, RepoFileSymbols[]][] {
    const groups = new Map<string, RepoFileSymbols[]>();
    for (const f of files) {
        const i = f.path.lastIndexOf('/');
        const dir = i >= 0 ? f.path.slice(0, i + 1) : '(akar repo)';
        const list = groups.get(dir) ?? [];
        list.push(f);
        groups.set(dir, list);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function sectionFiles(ctx: PromptContext): string {
    const { scan, repo, date } = ctx;
    const head = '## 8. Lokasi file (target struktur)';
    if (!scan) {
        return lines(head, 'Daftar file belum tersedia (pemindaian gagal). Isi manual, atau buat ulang lewat Pengaturan.') + '\n';
    }
    const note = scan.truncated ? ` Daftar dipotong di ${scan.files.length} file, jadi tidak lengkap.` : '';
    const out = [
        head,
        `Dibuat otomatis oleh bot pada ${date}: ${scan.files.length} file.${note} Path relatif terhadap akar repo. Bagian 8 ini ditulis ulang saat prompt dibuat ulang, bagian lain tidak disentuh.`,
    ];
    const focus = scan.files.find((f) => f.focus);
    if (focus) out.push(`File fokus: \`${focus.path}\``);
    out.push('Dikelompokkan per folder. Format: `nama file` (jenis): fungsi, rute, atau tipe di dalamnya.', '');

    if (scan.files.length === 0) {
        out.push(`Tidak ada file kode ditemukan untuk stack ${STACK_LABEL[repo.stack]}.`);
    }
    for (const [dir, list] of groupByDir(scan.files)) {
        out.push(`### ${dir}`);
        for (const f of list) {
            const name = f.path.slice(f.path.lastIndexOf('/') + 1);
            const focusMark = f.focus ? ' [FOKUS]' : '';
            const kind = f.summary ? ` (${f.summary})` : '';
            const symbols = f.symbols.length > 0 ? `: ${f.symbols.join(', ')}` : '';
            out.push(`- \`${name}\`${focusMark}${kind}${symbols}`);
        }
        out.push('');
    }
    return out.join('\n').trimEnd() + '\n';
}

export function buildFilesSection(ctx: PromptContext): string {
    return sectionFiles(ctx);
}

export function buildRepoPrompt(ctx: PromptContext): string {
    const { project, repo, date } = ctx;
    const commands = repo.checkCommands.map((c) => c.trim()).filter(Boolean);
    const rules = [...COMMON_RULES, ...STACK_RULES[repo.stack]];

    const parts = [
        lines(`# PROMPT ${ROLE_TITLE[repo.role]}: ${project} (${repo.id})`, `Versi: 1.0 | Diperbarui: ${date}`),
        lines(
            '## 1. Peran',
            `Kamu ${ROLE_ENGINEER[repo.role]} (${STACK_LABEL[repo.stack]}). Balas bahasa Indonesia, langsung ke solusi. Jelaskan istilah teknis dengan bahasa sehari-hari.`,
            'Chat ini khusus repo ini. Repo lain di project yang sama tidak diubah di sini.',
        ),
        lines(
            '## 2. Proyek',
            `- Project: ${project}`,
            `- Repo: ${repo.name} (tag \`${repo.id}\`), peran ${repo.role}`,
            `- Folder: ${repo.path}`,
            ...(repo.focusFile ? [`- File fokus: \`${repo.focusFile}\``] : []),
            'Tulis di sini tujuan project dan hal penting yang wajib diketahui Claude.',
        ),
        lines(
            '## 3. Stack dan perintah',
            `- Stack: ${STACK_LABEL[repo.stack]}`,
            `- URL dev / halaman uji: ${repo.devUrl || '(belum diisi)'}`,
            commands.length > 0
                ? `- Perintah cek kode, satu per baris:\n${commands.map((c) => `  - \`${c}\``).join('\n')}`
                : '- Perintah cek kode: (belum diisi)',
        ),
        lines(
            '## 4. Kontrak',
            'Belum diisi. Tulis endpoint, skema data, event, atau aturan yang dipakai repo lain dan tidak boleh diubah sepihak.',
        ),
        lines('## 5. Aturan kerja', numbered(rules)),
        lines(
            '## 6. Format jawaban',
            numbered([
                'Mulai dengan ringkasan singkat: apa yang berubah, apa yang dipertahankan, dan dampak ke repo lain.',
                `Satu blok kode per file. Di atas tiap blok tulis header \`### ${repo.id} <path>\` (path relatif akar repo) supaya bot bisa menerapkannya otomatis.`,
                'Kode LENGKAP siap timpa. Bila perubahan hanya satu atau dua baris di file besar, boleh tunjukkan baris yang diganti dan sebutkan dengan jelas.',
                'Akhiri dengan catatan uji (bagian 10) dan perintah cek kode (bagian 3).',
            ]),
        ),
        lines(
            '## 7. Standar kode',
            ...(STACK_RULES[repo.stack].length > 0
                ? STACK_RULES[repo.stack].map((r) => `- ${r}`)
                : ['Belum diisi. Tulis gaya kode dan larangan khusus repo ini.']),
        ),
        sectionFiles(ctx).trimEnd(),
        lines(
            '## 9. Urutan pengerjaan dan utang',
            'Belum diisi. Catat modul yang selesai, utang, dan keputusan yang ditahan.',
        ),
        lines(
            '## 10. Cara uji',
            'Catatan uji memakai format ini; `Lulus` dikosongkan sampai saya mengirim hasil:',
            '',
            '```markdown',
            '## Uji: <nama paket>',
            '1. <judul uji>',
            '    - Langkah: <perintah atau tindakan>',
            '    - Hasil benar: <yang diharapkan>',
            '    - Lulus: [ ]',
            '```',
            '',
            commands.length > 0
                ? `Urutan wajib: ${commands.map((c) => `\`${c}\``).join(', ')}, lalu uji fungsi.`
                : 'Urutan wajib: perintah cek kode (bagian 3), lalu uji fungsi.',
        ),
        lines('## 11. Menunggu dari saya', 'Belum ada.'),
        lines('## CHANGELOG', `- v1.0 (${date}): prompt dibuat otomatis oleh my-ai-bots-ui.`),
    ];
    return parts.join('\n\n') + '\n';
}

/** Prompt sudah ada: hanya bagian 8 (dan tanggal di header) yang diganti; bagian lain utuh. */
export function mergeRepoPrompt(existing: string, ctx: PromptContext): string {
    const chunks = splitChunks(existing);
    const section = buildFilesSection(ctx);

    const idx = chunks.findIndex((c) => c.id === '8');
    if (idx >= 0) {
        chunks[idx] = { ...chunks[idx], text: section };
    } else {
        const changelog = chunks.findIndex((c) => c.id === 'changelog');
        const at = changelog >= 0 ? changelog : chunks.length;
        chunks.splice(at, 0, { id: '8', title: '8. Lokasi file (target struktur)', text: section });
    }
    if (chunks[0]) {
        chunks[0] = { ...chunks[0], text: chunks[0].text.replace(/(Diperbarui:\s*)\d{4}-\d{2}-\d{2}/, `$1${ctx.date}`) };
    }
    return joinChunks(chunks);
}
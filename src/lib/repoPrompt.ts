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
    'Jawaban pertama setiap paket berupa daftar periksa berkas (bagian 6b butir 1). Bila ada berkas yang belum ada di chat, minta lalu BERHENTI: jangan menulis kode dan jangan menebak nama ekspor, prop, tipe, atau bentuk respons.',
    'Prompt ini tidak diperbarui sebelum ada hasil uji. Setelah menulis kode, jangan mencentang apa pun. Setelah saya kirim hasil uji, hanya yang terbukti lulus yang dicentang; yang gagal tetap [ ] dan dicatat penyebabnya.',
    'Berkas bersama yang berubah saya kirim ulang lengkap sebelum paket berikutnya. Bila saya lupa, tanya; jangan memakai versi lama dari ingatan.',
    'Prompt ini diperbarui hanya lewat blok `prompt-update` per bagian (format di bagian 11). Jangan pernah menulis ulang seluruh prompt, dan jangan mengganti satu bagian utuh bila cukup mengubah satu butir atau satu kalimat.',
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

/** Aturan 6c khusus repo frontend: pemeriksaan tampilan yang dijalankan bot sendiri di Chrome. */
const BROWSER_TEST_RULE =
    'Pemeriksaan tampilan di browser ditulis sebagai SATU Langkah berawalan `Chrome:` dengan langkah dipisah titik koma; bot menjalankannya sendiri di Chrome yang terlihat. Nilai ditulis dalam tanda kutip lurus ("). Perintah yang dikenal: `buka /path` (atau `buka localhost:3001/path`), `tunggu login manual` (bot berhenti sampai saya login sendiri di Chrome; jangan pernah menulis kata sandi, token, atau OTP), `klik "teks tombol atau tautan"`, `isi "label atau placeholder" dengan "nilai"`, `tekan "Enter"`, `tunggu 2 detik`, `lihat teks "..."`, `tidak ada teks "..."`, `lihat url "bagian alamat"`, `ada request "bagian alamat API"`, dan `tanpa error console`. Langkah boleh beberapa baris asal tiap baris berakhir `;`. Contoh: `Langkah: Chrome: buka /login; tunggu login manual; klik "Tambah"; isi "Nama" dengan "Uji"; klik "Simpan"; lihat teks "Berhasil"; tanpa error console`. Uji berawalan `Chrome:` tidak dicampur dengan perintah terminal. Pakai `lihat teks` hanya untuk teks yang pasti muncul di layar.';

/** Aturan 6c khusus repo frontend: uji tampilan yang dijalankan dari tab browser lewat URL, dengan berkas bot di `uji-bot/`. */
function urlTestRule(repo: RepoConfig): string {
    return [
        'Untuk uji tampilan di browser, utamakan Langkah `Browser:` dibanding `Chrome:` (`Chrome:` hanya bila saya minta). Uji ini dijalankan di tab browser saya lewat URL, jadi tidak butuh Chrome yang dibuka bot.',
        'Langkah ditulis tepat `Langkah: Browser: jalankan uji-bot/<paket>-<nomor>.json` tanpa backtick, dan berkas bot itu ikut ditulis di jawaban yang sama sebagai file kode: header `### [' +
            repo.id +
            '] uji-bot/<paket>-<nomor>.json`, label `json`. `<paket>` huruf kecil dan angka (boleh tanda hubung), `<nomor>` sama dengan nomor uji.',
        'Bentuk isi berkas: `{ "judul": "...", "data": { "nama": "teks bebas, boleh beberapa baris" }, "langkah": ["buka /halaman", "isi \\"Label\\" dengan \\"{{nama}}\\"", "klik \\"Tombol\\"", "lihat teks \\"Berhasil\\""] }`.',
        'Kosakata langkah sama dengan `Chrome:` (buka, klik, isi, tekan, tunggu N detik, lihat teks, tidak ada teks, lihat url, ada request, tanpa error console), kecuali `buka` hanya menerima path yang diawali `/` dan `tunggu login manual` dilewati karena tab sudah login. `tekan` hanya memicu penanganan tombol di halaman, bukan kirim form.',
        'Teks yang panjang atau berubah-ubah (misalnya teks tempelan) ditaruh di `data` dan dirujuk dengan `{{nama}}`. Jangan menulis kata sandi, token, atau OTP di berkas.',
        'Satu berkas untuk satu uji, tidak dicampur dengan perintah terminal atau `Chrome:`. Uji yang menambah atau mengubah data (misalnya menambah tugas) ditutup dengan langkah yang membersihkannya, atau Hasil benar menyebut apa yang harus saya bersihkan.',
    ].join(' ');
}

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

/** Bagian 7a dan 7b: khusus repo frontend. Isinya isian manual, jadi Sinkron hanya menambah bila belum ada. */
function sectionsFrontendExtra(repo: RepoConfig): string[] {
    const target = repo.id.toUpperCase();
    return [
        lines(
            '### 7a. Gaya UI',
            'Belum diisi. Tulis gaya tampilan yang dipakai repo ini supaya UI baru tetap seragam:',
            '- Pustaka UI dan CSS: (misalnya Tailwind, CSS Modules, atau komponen buatan sendiri)',
            '- Warna utama, font, dan jarak',
            '- Komponen dasar yang wajib dipakai ulang',
            'Bila repo tidak punya gaya UI khusus, tulis persis `- Gaya UI: tidak ada`.',
            `Perbarui lewat blok \`prompt-update\` dengan \`target: ${target}\` dan \`bagian: 7a\`.`,
        ),
        lines(
            '### 7b. Ringkasan fitur',
            'Belum diisi. Tulis fitur yang ada di project ini dengan bahasa sehari-hari, supaya mudah disampaikan ke pengguna dan dijadikan konten. Satu butir per fitur, tanpa nama berkas:',
            '- `<nama fitur>: <apa yang bisa dilakukan pengguna> (halaman atau menu)`',
            `Perbarui lewat blok \`prompt-update\` dengan \`target: ${target}\` dan \`bagian: 7b\` setiap paket yang menambah, mengubah, atau menghapus fitur yang terlihat pengguna.`,
        ),
    ];
}

/** Bagian 6: format jawaban yang dibaca otomatis oleh bot (parser claudeParser.ts). */
function sectionFormat(repo: RepoConfig): string {
    const header = `### [${repo.id}] path/ke/file.ext`;
    const fileRules = [
        `Setiap file ditulis sebagai satu blok kode berpagar tiga backtick dengan label bahasa, dan SATU baris header tepat di atasnya: \`${header}\`. Path relatif terhadap akar repo, memakai \`/\`, tanpa spasi, tanpa backtick, tanpa teks tambahan di baris itu.`,
        'Dilarang ada kalimat pengantar atau baris penjelasan antara header dan pagar kode. Penjelasan ditaruh di ringkasan.',
        'Jangan menulis path sebuah file sendirian di satu baris di luar header (misalnya di ringkasan). Sebut file di tengah kalimat atau dalam backtick, karena bot bisa mengira baris itu header.',
        'Isi blok adalah isi LENGKAP file, siap menimpa file lama. Dilarang: potongan, `// ... sisanya sama`, diff, atau instruksi seperti "tambahkan dua baris" di dalam blok bertajuk file. File besar tetap ditulis utuh; bila terlalu panjang untuk satu jawaban, bagi per paket, jangan memotong file.',
        'Kata pemicu "parsial" tidak boleh muncul di dekat header file: "tambahkan", "perubahannya", "sisa isi", "tidak berubah", "ganti baris", "ganti bagian", "ganti butir".',
        'Perubahan satu atau dua baris di file yang TIDAK saya kirim: tulis di bagian tersendiri berjudul `## Edit manual` di akhir kode. Per file pakai judul biasa seperti `**Di file src/contoh.ts**` (bukan header file), lalu baris lama dan baris pengganti dalam dua blok berpagar tanpa header file. Utamakan meminta file lalu menulisnya utuh.',
    ];
    const answerSteps = [
        'Daftar periksa berkas: tiap berkas yang akan diubah dan yang akan diimpor ditandai "ada di chat" atau "belum ada". Bila ada yang belum ada, tulis SEMUA yang belum ada sebagai satu blok kode berlabel `minta-berkas` (satu path per baris, diawali `- `, tanpa teks lain di dalam blok; contoh isi: `- src/lib/contoh.ts`), lalu BERHENTI; butir berikutnya baru dikerjakan setelah semuanya ada. Bila semua berkas sudah ada, blok itu tidak perlu ditulis. Blok ini dibaca halaman Salin berkas di bot.',
        'Ringkasan singkat: apa yang berubah, apa yang dipertahankan, dan dampak ke repo lain. Perubahan kontrak diumumkan di sini sebelum kode.',
        'Kode per file, sesuai 6a.',
        'Perintah dalam blok `powershell` (asumsi Windows), satu perintah per baris, tanpa header file. Seed: `npx tsx scripts/<nama>.ts`, pembersihannya `npx tsx scripts/<nama>.ts --hapus` (bot mengenali dua pola ini).',
        ...(repo.role === 'backend'
            ? [
                  'Koleksi Postman siap import, ditulis seperti file biasa: header `### [POSTMAN] postman/nama.postman_collection.json` lalu blok `json`.',
              ]
            : []),
        'Catatan uji sesuai 6c, semua `Lulus: [ ]` kosong.',
        'Hal yang perlu dicek dan asumsi (termasuk temuan bug atau risiko keamanan, ditulis terpisah dari fitur).',
        'Bila saya meminta daftar tugas: tulis SEMUA tugas dalam satu blok kode berlabel `tugas`, satu tugas per baris, bentuk `- judul | prioritas | deskripsi singkat | catatan`. Prioritas hanya `rendah`, `sedang`, atau `tinggi` (boleh dikosongkan, deskripsi dan catatan boleh dihilangkan). Catatan diisi hal yang perlu saya siapkan untuk tugas itu, terutama berkas apa saja yang harus saya kirim (path dipisah koma). Tanpa teks lain di dalam blok, dan jangan memakai tanda `|` di dalam judul, deskripsi, atau catatan. Blok ini saya tempel di halaman Tugas di bot, jadi jangan dicampur dengan kode file.',
        'Daftar bagian prompt yang akan diupdate setelah hasil uji masuk (hanya daftar, isinya belum ditulis).',
        'Status tugas: setiap jawaban yang berisi blok `prompt-update` ditutup dengan satu baris status tugas (selesai, belum selesai, atau menunggu saya) beserta alasannya. Tugas dinyatakan selesai hanya bila semua blok sudah ditempel dan semua uji yang berlaku sudah lulus (aturan 8).',
    ];
    const testRules = [
        'Catatan uji TIDAK boleh di dalam pagar kode. Tulis sebagai teks biasa.',
        `Satu judul per sisi, tepat bentuk ini: \`## Uji: <nama paket>, sisi ${repo.id}\`. Jangan menulis kata \`Uji:\` di tempat lain sebelum judul pertama (bot memakai kemunculan pertama sebagai nama paket).`,
        'Setiap uji punya tiga bagian: judul uji tepat SATU baris di atas `Langkah:` (tanpa baris lain di antaranya), lalu `Hasil benar:`, lalu `Lulus: [ ]`.',
        'Nomor MULAI DARI 1. Kotak `Lulus` selalu kosong.',
        'Langkah dan Hasil benar boleh beberapa baris, tetapi jangan menyisipkan baris yang diawali `Langkah:`, `Hasil benar:`, atau `Lulus:` di dalamnya.',
        'Langkah berupa perintah terminal ditulis dalam backtick, satu perintah per pasang backtick (beberapa perintah boleh dipisah koma atau kata "lalu"), tanpa `&&`, `;`, atau `|`, dan tanpa tindakan manual di baris yang sama. Bot punya tombol Play yang menjalankan perintah itu di folder repo dan menandai Lulus otomatis bila perintah berhasil (kode keluar 0). Karena itu pilih perintah yang gagal bila hasilnya salah, misalnya tes, lint, atau typecheck.',
        'Dilarang menulis perintah yang berjalan terus atau mengubah dependensi sebagai Langkah: `npm run dev`, `npm start`, `php artisan serve`, `php artisan queue:work`, `npm install`, `composer require`. Pemeriksaan yang harus dilihat mata (halaman, respons, tampilan) ditulis sebagai kalimat tindakan biasa tanpa backtick perintah, supaya tidak bisa lulus otomatis.',
        ...(repo.role === 'frontend' ? [BROWSER_TEST_RULE, urlTestRule(repo)] : []),
        'Uji yang belum bisa jalan: satu baris `Belum bisa diuji: ...` (satu baris saja).',
        'Baris di luar uji yang diawali `## `, atau (angka dan titik opsional) lalu kata Kode, Perintah, Postman, Catatan uji, Hal yang perlu, Bagian prompt, Daftar periksa, Ringkasan, atau Cara uji, dianggap penutup blok kode tanpa pagar. Tetap pakai pagar kode di semua blok.',
    ];

    return lines(
        '## 6. Format jawaban',
        'Jawabanku ditempel ke bot yang membaca blok kode menjadi file lalu menulisnya ke repo. Format yang salah membuat file tidak terbaca atau, lebih buruk, menimpa file asli dengan potongan. Patuhi semuanya.',
        '',
        '### 6a. Header dan isi file',
        numbered(fileRules),
        '',
        '### 6b. Urutan jawaban (selalu urut)',
        numbered(answerSteps),
        '',
        '### 6c. Catatan uji (dibaca bot menjadi daftar uji)',
        numbered(testRules),
    );
}

/** Bagian 11: alur kerja dan cara memperbarui prompt per bagian (blok prompt-update). */
function sectionWaiting(repo: RepoConfig): string {
    const target = repo.id.toUpperCase();
    return lines(
        '## 11. Menunggu dari saya',
        'Belum ada.',
        '- Alur kerja: setelah kode saya terapkan dan uji, saya kirim hasil ujinya per nomor (misalnya "1 sampai 8 lulus, 9 gagal: ..."). Prompt baru diperbarui setelah itu.',
        `- Prompt ini diperbarui lewat blok \`prompt-update\` per bagian, dengan \`target: ${target}\` (id repo huruf besar). Jangan menulis ulang seluruh prompt, dan jangan mengganti satu bagian utuh bila cukup mengubah satu butir atau satu kalimat. Bagian 8 tidak diupdate karena ditulis ulang oleh bot.`,
        '- Bentuk satu blok (satu blok per perubahan):',
        '',
        '```prompt-update',
        `target: ${target}`,
        'bagian: 9b',
        'aksi: ganti-butir',
        'cari: awal teks butir yang diganti',
        '---',
        '- teks butir baru | Dikerjakan: [x] Diuji: [x]',
        '```',
        '',
        '- Isi `aksi`: `ganti-bagian`, `ganti-butir`, `hapus-butir`, `sisip-awal`, `sisip-akhir`, `sisip-setelah-butir`, `ganti-teks`, `hapus-teks`.',
        '- `cari:` diisi awal teks butir (untuk aksi butir) atau kalimat persis (untuk aksi teks). Baris `---` memisahkan kepala blok dari isi baru. Isi baru hanya teks penggantinya; untuk `hapus-butir` dan `hapus-teks` isinya kosong.',
        '- Utang di bagian 9b tidak dihapus. Yang selesai diganti centangnya dengan `ganti-butir`, yang baru ditambah dengan `sisip-akhir`.',
        '- Entri CHANGELOG baru ditulis dengan `bagian: changelog` dan `aksi: sisip-awal` (entri terbaru di paling atas). Baris `Versi` dan tanggal `Diperbarui` di header diperbarui otomatis oleh bot dari entri teratas itu, jadi tidak perlu diubah lewat blok.',
        '- Setiap blok ditutup dengan baris `akhir-update`. Kolom Update diisi dengan tombol salin pada blok kodenya, bukan seleksi manual, supaya baris `---` dan awalan `- ` tidak hilang.',
    );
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
            'Format yang disarankan, satu butir per baris:',
            '- `METHOD /path`: bentuk respons, kode error, dan siapa pemakainya.',
            'Perubahan kontrak diumumkan dulu di ringkasan (apa, kenapa, dampak ke repo lain), baru kodenya ditulis.',
        ),
        lines('## 5. Aturan kerja', numbered(rules)),
        sectionFormat(repo),
        lines(
            '## 7. Standar kode',
            ...(STACK_RULES[repo.stack].length > 0
                ? STACK_RULES[repo.stack].map((r) => `- ${r}`)
                : ['Belum diisi. Tulis gaya kode dan larangan khusus repo ini.']),
        ),
        ...(repo.role === 'frontend' ? sectionsFrontendExtra(repo) : []),
        sectionFiles(ctx).trimEnd(),
        lines(
            '## 9. Urutan pengerjaan dan utang',
            '### 9a. Urutan',
            'Belum diisi. Catat modul yang selesai, urutan berikutnya, dan keputusan yang ditahan.',
            '',
            '### 9b. Utang',
            'Belum diisi. Satu butir per baris, jangan dihapus, hanya dicentang. Format: `- <butir> | Dikerjakan: [ ] Diuji: [ ]`.',
        ),
        lines(
            '## 10. Cara uji',
            `Catatan uji memakai format ini (judul uji tepat satu baris di atas \`Langkah:\`); \`Lulus\` dikosongkan sampai saya mengirim hasil:`,
            '',
            '```markdown',
            `## Uji: <nama paket>, sisi ${repo.id}`,
            '1. <judul uji>',
            '    - Langkah: <perintah dalam backtick, atau kalimat tindakan manual>',
            '    - Hasil benar: <yang diharapkan>',
            '    - Lulus: [ ]',
            '```',
            '',
            commands.length > 0
                ? `Langkah berupa perintah ditulis dalam backtick supaya bisa dijalankan tombol Play di bot (contoh isi: \`${commands[0]}\`); Lulus ditandai otomatis bila perintah berhasil. Server yang jalan terus (dev, serve) dan perubahan dependensi tidak boleh jadi Langkah.`
                : 'Langkah berupa perintah ditulis dalam backtick supaya bisa dijalankan tombol Play di bot; Lulus ditandai otomatis bila perintah berhasil. Server yang jalan terus (dev, serve) dan perubahan dependensi tidak boleh jadi Langkah.',
            commands.length > 0
                ? `Urutan wajib: ${commands.map((c) => `\`${c}\``).join(', ')}, lalu uji fungsi.`
                : 'Urutan wajib: perintah cek kode (bagian 3), lalu uji fungsi.',
            'Uji yang belum bisa jalan ditulis di `Belum bisa diuji:`, bukan dihitung gagal.',
        ),
        sectionWaiting(repo),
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

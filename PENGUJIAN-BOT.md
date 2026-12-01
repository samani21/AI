
## Uji: <nama paket>, sisi ${repo.id}\`. Jangan menulis kata \`Uji:\` di tempat lain sebelum judul pertama
### BOT
1. Cek kode
  - Langkah: npm run typecheck, npm run build, npm run lint, npm test, npx tsc --noEmit
  - Hasil benar: semua bersih
  - Lulus: [x]
2. Prompt baru memakai template baru
  - Langkah: simpan isi bagian 2, 4, 9, 11 yang sudah kamu isi. Hapus PROMPT-REPO.md di repo uji, lalu buat tab project baru dan selesaikan wizard dengan "Buat prompt tiap repo" aktif.
  - Hasil benar: PROMPT-REPO.md baru memuat bagian 6a, 6b, 6c, dan bagian 9a dan 9b. Header contoh tertulis ### [bot] path/ke/file.ext dan bagian 8 berisi daftar file seperti sebelumnya.
  - Lulus: [x]
3. Pembaruan tetap hanya menyentuh bagian 8
  - Langkah: edit satu kalimat di bagian 2 prompt baru, lalu jalankan ulang pembuatan prompt dari Pengaturan.
  - Hasil benar: kalimat di bagian 2 tetap, bagian 8 dan tanggal di baris Versi berubah.
  - Lulus: [x]
4. Bot membaca jawaban AI dengan format baru
  - Langkah: tempel jawaban contoh di halaman Orkestrator: satu file berheader ### [bot] src/lib/contoh.ts diikuti blok kode, lalu ## Uji: Paket A, sisi bot dengan dua uji.
  - Hasil benar: satu file terdeteksi dengan target bot, nama paket "Paket A", dua uji terdaftar bernomor 1 dan 2.
  - Lulus: [x]
5. Halaman Prompt membaca bagian baru
  - Langkah: buka halaman /prompt untuk repo uji.
  - Hasil benar: daftar bagian tampil tanpa error. Bagian 6, 9, dan 10 terbaca, dan sub-bagian 6a sampai 6c serta 9a dan 9b tidak merusak daftar.
  - Lulus: [x]

### Belum bisa diuji
...` (satu baris saja).',

## Uji: `) bukan batas bagian. */
### BOT
1. Halaman Prompt memuat file lama
  - Langkah: Biarkan PROMPPANEL.md lama (berpenanda FE, BE, CANVAS) di akar bot, buka http://localhost:4000/prompt.
  - Hasil benar: Kartu ringkasan menampilkan baris FE, BE, dan CANVAS (bila ada isinya) dengan versi dan jumlah bagian yang sama seperti sebelumnya.
  - Lulus: [x]
2. Kolom impor mengikuti repo project
  - Langkah: Di Pengaturan, tambah repo dengan id api, lalu muat ulang halaman Prompt.
  - Hasil benar: Kartu Impor punya kolom "Prompt API" selain kolom untuk id repo lain dan CANVAS. Tidak ada kolom yang tertulis mati.
  - Lulus: [x]
3. Impor satu target saja
  - Langkah: Tempel prompt utuh (yang punya ## 1.) hanya di kolom "Prompt API", klik tombol impor.
  - Hasil benar: Muncul pesan sukses. PROMPPANEL.md memuat blok BEGIN API dan END API, dan blok target lain tidak berubah. Cadangan masuk ke prompt-backups/.
  - Lulus: [x]
4. Tombol salin per target
  - Langkah: Klik "Salin API" lalu "Salin semua", tempel hasilnya ke editor teks.
  - Hasil benar: "Salin API" hanya berisi prompt API. "Salin semua" berisi semua prompt yang terisi, dipisah garis ====.
  - Lulus: [x]
5. Update lewat blok prompt-update dengan target id repo
  - Langkah: Di kartu Update tempel blok berikut lalu klik Periksa dan Terapkan: baris prompt-update, target: api, bagian: 11, aksi: sisip-akhir, ---, - uji butir.
  - Hasil benar: Hasil periksa berstatus Siap untuk target API bagian 11. Setelah Terapkan, teks - uji butir muncul di bagian 11 prompt API saja.
  - Lulus: [x]
6. Update lewat format lama PROMPT <TARGET>
  - Langkah: Tempel teks yang berisi baris PROMPT API, lalu baris GANTI BAGIAN 11, lalu satu baris isi bagian, klik Periksa.
  - Hasil benar: Operasi dikenali untuk target API.
  - Lulus: [x]
7. Target tidak dikenal
  - Langkah: Tempel blok prompt-update dengan target: zzz, klik Periksa.
  - Hasil benar: Muncul satu operasi berstatus Manual dengan keterangan Target "zzz" tidak dikenal beserta daftar pilihan. Pesan "belum diimpor" tidak muncul.
  - Lulus: [x]
8. Target belum diimpor
  - Langkah: Tempel blok prompt-update untuk target yang punya kolom impor tetapi belum pernah diimpor, klik Periksa.
  - Hasil benar: Muncul pesan error bahwa prompt target itu belum diimpor.
  - Lulus: [x]

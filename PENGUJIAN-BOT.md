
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

## Uji: Prompt per target lewat baris target
### BOT
1. Migrasi otomatis dari PROMPPANEL.md
  - Langkah: pastikan PROMPPANEL.md masih ada di akar repo, jalankan npm run dev, buka http://localhost:4000/prompt
  - Hasil benar: kartu 1 menampilkan BE, BOT, CANVAS, FE (urut abjad) dengan versi dan jumlah bagian yang sama seperti sebelumnya. Folder prompts/ berisi BE.md, BOT.md, CANVAS.md, FE.md. PROMPPANEL.md tidak ada lagi di akar dan berpindah ke prompt-backups/.
  - Lulus: [x]
2. Impor target baru lewat baris target
  - Langkah: di kartu Impor tempel baris "target: demo" lalu satu prompt lengkap yang punya bagian "## 1." di bawahnya, klik Simpan prompt
  - Hasil benar: petunjuk hijau "Target DEMO: prompt baru". Setelah simpan muncul notifikasi "Prompt DEMO dibuat.", baris DEMO muncul di kartu 1, prompts/DEMO.md ada dan tidak memuat baris target.
  - Lulus: [x]
3. Impor tanpa baris target ditolak
  - Langkah: kosongkan kolom impor, tempel prompt lengkap tanpa baris "target:" di awal
  - Hasil benar: muncul petunjuk kuning "Baris pertama harus target: NAMA" dan tombol Simpan prompt nonaktif.
  - Lulus: [x]
4. Impor ulang target yang sudah ada
  - Langkah: tempel "target: BOT" lalu prompt BOT lengkap, klik Simpan prompt
  - Hasil benar: petunjuk "prompt lama diganti, cadangan dibuat". Setelah simpan muncul "Prompt BOT diperbarui. Cadangan: BOT__...md" dan berkas itu ada di prompt-backups/.
  - Lulus: [x]
5. Hapus target dengan konfirmasi
  - Langkah: di kartu 1 klik Hapus pada DEMO, lalu klik Ya, hapus
  - Hasil benar: sebelum konfirmasi tidak ada yang terhapus. Setelah itu DEMO hilang dari daftar, prompts/DEMO.md hilang, ada DEMO__...md di prompt-backups/, notifikasi "Prompt DEMO dihapus." Klik Batal membatalkan tanpa efek.
  - Lulus: [x]
6. Update prompt tetap berjalan
  - Langkah: tempel respons berisi empat blok prompt-update target BOT ke kartu 3, klik Periksa lalu Terapkan
  - Hasil benar: empat operasi berstatus Siap, setelah Terapkan hanya prompts/BOT.md yang berubah dan hanya BOT yang dicadangkan. Berkas target lain tidak tersentuh.
  - Lulus: [x]
7. Target tidak dikenal di blok update
  - Langkah: tempel satu blok prompt-update dengan "target: XYZ" (belum diimpor), klik Periksa
  - Hasil benar: satu baris berstatus Manual dengan pesan target tidak dikenal beserta daftar pilihan, tombol Terapkan tidak aktif, tidak ada berkas yang berubah.
  - Lulus: [x]
8. Daftar kosong
  - Langkah: hapus semua target lewat kartu 1, muat ulang halaman
  - Hasil benar: kartu 1 menampilkan pesan belum ada prompt, kolom kartu 3 nonaktif dengan teks "Impor prompt dulu.", impor tetap bisa dipakai.
  - Lulus: [x]

## Uji: Penutup blok update tanpa pagar
### BOT
1. Teks sesudah blok terakhir tidak ikut tertulis
  - Langkah: impor prompt kecil dengan baris "target: DEMO" yang punya bagian "## 1." dan "## CHANGELOG". Tempel ke kartu 3 hasil salin layar (tanpa pagar) berisi dua blok prompt-update target DEMO (changelog sisip-awal dan bagian 1 sisip-akhir), lalu di bawahnya judul "Hal yang perlu dicek dan asumsi" dengan dua butir dan judul "Temuan, terpisah dari fitur" dengan satu butir. Klik Periksa lalu Terapkan.
  - Hasil benar: dua operasi berstatus Siap. Ringkasan perubahan changelog hanya menambah baris yang ada di blok. Setelah Terapkan, prompts/DEMO.md tidak memuat teks "Hal yang perlu dicek" maupun "Temuan".
  - Lulus: [x]
2. Blok berpagar tetap berjalan
  - Langkah: tempel dua blok prompt-update berpagar target DEMO dengan baris baru yang berbeda dari uji 1, lalu teks yang sama di bawahnya. Klik Periksa lalu Terapkan.
  - Hasil benar: dua operasi berstatus Siap, hanya baris dalam blok yang ditulis ke prompts/DEMO.md.
  - Lulus: [x]
3. Baris isi yang mirip judul penutup tidak terpotong
  - Langkah: tempel hasil salin layar satu blok prompt-update target DEMO, bagian 1, sisip-akhir, yang isinya memuat baris "Catatan uji memakai format ini." dan baris "6. Hal yang perlu dicek dan asumsi (termasuk temuan bug)". Klik Periksa lalu Terapkan.
  - Hasil benar: satu operasi Siap dan kedua baris itu tertulis utuh di prompts/DEMO.md.
  - Lulus: [x]
4. Blok berurutan tanpa pagar tetap terbaca semua
  - Langkah: tempel hasil salin layar empat blok prompt-update target DEMO berurutan (bagian 0, 9b, 11, changelog) diikuti judul "Bagian prompt yang akan diupdate" dengan daftar. Klik Periksa.
  - Hasil benar: empat operasi terbaca, tidak ada tambahan operasi, dan teks daftar di bawahnya tidak muncul di ringkasan perubahan.
  - Lulus: [x]


## Uji: Postman per project
### BOT
1. Typecheck lulus
  - Langkah: jalankan npm run typecheck di folder repo.
  - Hasil benar: selesai tanpa error. Bila ada pemanggil useOrchestrator atau usePostmanEditor di berkas lain yang belum saya lihat, error muncul di sini dan kirim ke saya.
  - Lulus: [x]
2. Lint lulus
  - Langkah: jalankan npm run lint.
  - Hasil benar: selesai tanpa error baru.
  - Lulus: [x]
3. Tab utama mempertahankan data lama
  - Langkah: pastikan folder postman-env belum ada dan postman-env.json lama masih berisi variabel. Jalankan npm run dev, buka http://localhost:4000/postman di tab project pertama (p-main).
  - Hasil benar: bilah tab project tampil di atas. Variabel dari postman-env.json lama muncul di panel Env Postman. Path koleksi yang dibuka sebelumnya masih terbuka.
  - Lulus: [x]
4. Tab baru mulai kosong
  - Langkah: di halaman Postman, tekan tombol + di bilah tab untuk membuat project baru, lalu buka panel Env Postman.
  - Hasil benar: halaman dimuat ulang. Belum ada koleksi yang dibuka (muncul pesan "Belum ada koleksi yang dibuka") dan panel env menampilkan "Belum ada variabel".
  - Lulus: [x]
5. Path koleksi terpisah per tab
  - Langkah: di tab baru, isi Pengaturan repo BE lewat halaman Orkestrator bila perlu, lalu di halaman Postman pilih atau buka satu collection. Pindah ke tab pertama, lalu kembali ke tab baru.
  - Hasil benar: tab pertama tetap membuka koleksi lamanya, tab baru tetap membuka koleksi yang dipilih tadi. Membuka koleksi di satu tab tidak mengubah tab lain.
  - Lulus: [x]
6. Env terpisah per tab
  - Langkah: di tab baru, tambah variabel coba_b bernilai 2, tekan "Simpan env". Pindah ke tab pertama, buka panel env. Lalu kembali ke tab baru.
  - Hasil benar: tab pertama tidak punya coba_b. Tab baru masih punya coba_b. Perintah Get-ChildItem postman-env menampilkan berkas milik tab baru.
  - Lulus: [x]
7. Env lama tidak ditimpa
  - Langkah: di tab pertama, ubah satu variabel lalu "Simpan env". Jalankan Get-ChildItem postman-env dan Get-Content postman-env.json.
  - Hasil benar: berkas p-main.json muncul di folder postman-env dengan perubahan itu. Isi postman-env.json lama tidak berubah.
  - Lulus: [x]
8. Terapkan dari Orkestrator membuka koleksi di tab yang benar
  - Langkah: di Orkestrator tab A, tempel jawaban Claude yang berisi satu berkas koleksi Postman, tekan "Terapkan". Buka halaman Postman di tab A, lalu pindah ke tab B.
  - Hasil benar: tab A membuka koleksi hasil Terapkan, tab B tidak ikut terbuka.
  - Lulus: [x]
9. Ekspor env hanya memuat env tab aktif
  - Langkah: di tab baru, tekan "Ekspor env" lalu buka berkas yang terunduh.
  - Hasil benar: berkas memuat coba_b dan nilai bawaan Pengaturan tab itu, dan tidak memuat variabel tersimpan milik tab pertama.
  - Lulus: [x]

### Belum bisa diuji
collection BE belum punya script yang mengubah variabel, jadi isi changedVars belum bisa dipastikan lewat Play.

## Uji: <nama paket>, sisi ${repo.id}\`. Jangan menulis kata \`Uji:\` di tempat lain sebelum judul pertama
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint
  - Hasil benar: keduanya selesai tanpa error
  - Lulus: [x]
2. Prompt baru repo BE memuat aturan dan penjelasan blok
  - Langkah: di Pengaturan, buat pratinjau prompt untuk repo dengan id be yang belum punya file prompt
  - Hasil benar: bagian 5 punya butir 10 tentang prompt-update, bagian 11 memuat contoh blok dengan target: BE, daftar aksi, dan aturan akhir-update
  - Lulus: [x]
3. Target mengikuti id repo
  - Langkah: buat pratinjau prompt untuk repo dengan id bot
  - Hasil benar: contoh blok di bagian 11 memakai target: BOT
  - Lulus: [x]
4. Contoh blok dikenali parser
  - Langkah: impor prompt hasil setup di halaman Prompt, tempel blok prompt-update dengan bagian: changelog, aksi: sisip-awal, isi satu entri - v1.1 (...), lalu tutup dengan akhir-update
  - Hasil benar: operasi berstatus Siap (bukan Manual) dan entri masuk paling atas CHANGELOG setelah diterapkan
  - Lulus: [x]
5. Bagian prompt baru tetap terbaca lengkap
  - Langkah: impor prompt baru di halaman Prompt dan lihat daftar bagian
  - Hasil benar: bagian 1 sampai 11 dan CHANGELOG semuanya muncul, tidak ada bagian yang terpotong oleh contoh blok di bagian 11
  - Lulus: [x]
6. Prompt lama tidak berubah selain bagian 8
  - Langkah: jalankan buat ulang prompt pada repo yang file prompt-nya sudah ada
  - Hasil benar: hanya bagian 8 dan tanggal Diperbarui yang berubah; bagian 5 dan 11 lama tetap sama
  - Lulus: [x]

### Belum bisa diuji
...` (satu baris saja).',

## Uji: Halaman Database
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint.
  - Hasil benar: keduanya selesai tanpa error.
  - Lulus: [x]
2. Menu dan keadaan kosong
  - Langkah: buka http://localhost:4000/database pada project yang belum punya koneksi database.
  - Hasil benar: menu "Database" tampil dan aktif, form "Database baru" terbuka dengan host 127.0.0.1, port 3306, pengguna root, kata sandi kosong, dan path mysql.exe terisi bawaan.
  - Lulus: [x]
3. Tambah database tanpa kata sandi
  - Langkah: isi nama database db_usahaku, biarkan kata sandi kosong, tekan "Simpan dan muat struktur".
  - Hasil benar: muncul tab bernama db_usahaku, daftar tabel tampil, dan jumlah serta nama tabelnya sama dengan hasil perintah SHOW TABLES di PowerShell.
  - Lulus: [x]
4. Struktur tabel saat diklik
  - Langkah: klik salah satu tabel di daftar, lalu bandingkan dengan DESCRIBE <nama tabel> di mysql.
  - Hasil benar: kolom, tipe, null, kunci, dan default di halaman sama dengan hasil DESCRIBE; bagian Index juga terisi.
  - Lulus: [x]
5. Relasi keluar dan masuk
  - Langkah: buka tabel yang punya foreign key, lalu klik nama tabel tujuan di bagian "Relasi keluar".
  - Hasil benar: tabel asal menampilkan relasi keluar lengkap dengan ON DELETE dan ON UPDATE; tabel tujuan terbuka dan menampilkan tabel asal tadi di "Relasi masuk".
  - Lulus: [x]
6. Salin struktur satu tabel
  - Langkah: klik ikon salin pada satu baris tabel, lalu tempel di editor teks.
  - Hasil benar: muncul pesan "Struktur <nama tabel> disalin."; isi tempelan memuat kolom, index, relasi keluar, dan relasi masuk tabel itu.
  - Lulus: [x]
7. Salin semua
  - Langkah: tekan "Salin semua" lalu tempel di editor teks.
  - Hasil benar: tempelan diawali DATABASE db_usahaku dan memuat setiap tabel di daftar.
  - Lulus: [x]
8. Satu database satu tab
  - Langkah: tekan "+ Database", isi database kedua, simpan, lalu pindah antar tab.
  - Hasil benar: tab kedua muncul; tiap tab menampilkan tabelnya sendiri; kembali ke tab pertama tidak memicu error.
  - Lulus: [x]
9. Path mysql salah
  - Langkah: tekan "Ubah", isi path mysql.exe yang salah, simpan.
  - Hasil benar: muncul pesan merah "Berkas mysql tidak ditemukan di ..."; setelah path dibetulkan dan disimpan, struktur tampil lagi.
  - Lulus: [x]
10. Kata sandi tidak bocor ke browser
  - Langkah: buka DevTools tab Network, muat ulang halaman, lihat respons /api/database (list dan schema).
  - Hasil benar: respons hanya memuat hasPassword, tidak ada field password.
  - Lulus: [x]
11. Hapus tab database
  - Langkah: tekan "Hapus" pada tab kedua dan setujui konfirmasi.
  - Hasil benar: tab hilang, tab pertama tetap utuh, dan database aslinya tidak berubah.
  - Lulus: [x]
12. Terpisah per project
  - Langkah: pindah ke tab project lain di bilah atas, buka halaman Database, lalu kembali ke tab project semula.
  - Hasil benar: tab project lain menampilkan daftar databasenya sendiri (kosong bila belum ada), dan tab project semula tetap memuat db_usahaku.
  - Lulus: [x]

### Belum bisa diuji
koneksi dengan kata sandi, menunggu server MySQL yang memakai kata sandi.

## Uji: <nama paket>, sisi ${repo.id}\`. Jangan menulis kata \`Uji:\` di tempat lain sebelum judul pertama
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint
  - Hasil benar: keduanya selesai tanpa error
  - Lulus: [x]
2. Menu Salin berkas tampil
  - Langkah: jalankan npm run dev, buka http://localhost:4000, lihat menu di header
  - Hasil benar: menu "Salin berkas" ada di semua halaman, dan membukanya menampilkan halaman dengan bilah tab project dan chip repo
  - Lulus: [x]
3. Daftar dari blok minta-berkas
  - Langkah: di /salin pilih repo bot, tempel teks berisi blok berlabel minta-berkas dengan dua baris - src/lib/types.ts dan - src/lib/client.ts
  - Hasil benar: tertulis "2 path dikenali, dari blok minta-berkas"
  - Lulus: [x]
4. Daftar dari format jawaban lama
  - Langkah: tempel jawaban AI lama yang memuat baris seperti "- src/lib/client.ts, src/lib/response.ts, belum ada." dan baris lain bertanda "ada di chat"
  - Hasil benar: hanya path pada baris "belum ada" yang dikenali, sumbernya "dari baris belum ada"
  - Lulus: [ ]
5. Ketik path manual
  - Langkah: kosongkan kotak, ketik dua baris: src/lib/types.ts dan src/app/page.tsx
  - Hasil benar: 2 path dikenali, sumbernya "dari baris berisi satu path"; kalimat biasa tidak ikut terbaca
  - Lulus: [x]
6. Baca dan salin satu berkas
  - Langkah: tekan Baca berkas, tekan Salin pada satu berkas, tempel hasilnya ke editor teks
  - Hasil benar: baris pertama ### [bot] src/lib/types.ts, baris kedua pagar tiga backtick dengan label bahasa, lalu isi lengkap berkas, lalu pagar penutup; tombol berubah jadi centang
  - Lulus: [x]
7. Salin semua
  - Langkah: tekan "Salin semua", tempel ke editor teks
  - Hasil benar: semua berkas berstatus Siap tersusun berurutan, dipisah satu baris kosong
  - Lulus: [x]
8. Berkas yang isinya memuat pagar tiga backtick
  - Langkah: baca src/lib/repoPrompt.ts lalu salin, periksa pagar pembuka dan penutup hasil salinan
  - Hasil benar: pagar pembuka dan penutup lebih panjang dari tiga backtick bila isi berkas memuat deretan tiga backtick
  - Lulus: [x]
9. Berkas rahasia diblokir
  - Langkah: ketik .env dan bot-config.json lalu Baca berkas
  - Hasil benar: keduanya berstatus Diblokir dan tidak ada isi yang tampil atau tersalin
  - Lulus: [x]
10. Path berbahaya dan berkas tidak ada
  - Langkah: ketik ../../Windows/win.ini dan src/tidak-ada.ts lalu Baca berkas
  - Hasil benar: path pertama tidak dikenali atau berstatus Gagal tanpa membaca isi apa pun; path kedua berstatus Tidak ada
  - Lulus: [x]
11. Pindah tab project
  - Langkah: setelah ada hasil baca, buat atau pilih tab project lain di bilah tab
  - Hasil benar: kotak daftar dan hasil baca kosong kembali, chip repo mengikuti project yang dipilih
  - Lulus: [x]
12. Template prompt baru
  - Langkah: di Pengaturan pada repo bot, buat pratinjau prompt repo (tanpa menulis), cari bagian 6b butir 1
  - Hasil benar: butir 1 menyebut blok berlabel minta-berkas dengan baris diawali -
  - Lulus: [x]
13. Parser Orkestrator tidak terganggu
  - Langkah: di Orkestrator tempel jawaban AI yang memuat blok minta-berkas di daftar periksa lalu satu file berformat ### [bot] path
  - Hasil benar: hanya file berformat header yang muncul di daftar Terapkan; isi blok minta-berkas tidak menjadi file
  - Lulus: [x]

### Belum bisa diuji
...` (satu baris saja).',

## Uji: Perbaikan baca daftar belum ada
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint
  - Hasil benar: keduanya selesai tanpa error
  - Lulus: [x]
2. Salinan dari layar (tanpa poin dan backtick)
  - Langkah: di /salin tempel tiga baris: src/app/prompt/page.tsx, belum ada. Tempat tombol Sinkron diletakkan., src/hooks/usePromptManager.ts, belum ada. Hook yang saya perluas., dan src/lib/types.ts, ada di chat. Tidak diubah.
  - Hasil benar: tertulis "2 path dikenali, dari baris belum ada"; src/lib/types.ts tidak ikut
  - Lulus: [x]
3. Beberapa path dalam satu baris
  - Langkah: tempel src/lib/client.ts, src/lib/response.ts, src/lib/errorMessage.ts, belum ada. Ketiganya pembungkus fetch.
  - Hasil benar: 3 path dikenali, sumbernya "dari baris belum ada"
  - Lulus: [x]
4. Format dengan poin dan backtick tetap terbaca
  - Langkah: tempel - `src/lib/client.ts`, `src/lib/response.ts`, belum ada.
  - Hasil benar: 2 path dikenali, sumbernya "dari baris belum ada"
  - Lulus: [x]
5. Path di kalimat penjelasan tidak ikut
  - Langkah: tempel src/a.ts, belum ada. Acuan untuk src/b.ts dan src/c.ts.
  - Hasil benar: hanya src/a.ts dikenali
  - Lulus: [x]
6. Blok minta-berkas dan ketik manual tidak berubah
  - Langkah: ulangi uji 3 dan uji 5 dari paket sebelumnya (blok minta-berkas dua baris, lalu dua baris path polos)
  - Hasil benar: hasil sama seperti sebelumnya
  - Lulus: [x]
7. Baca berkas dari hasil tempel layar
  - Langkah: dari uji 2, tekan Baca berkas
  - Hasil benar: path yang ada di repo berstatus Siap, yang tidak ada berstatus Tidak ada
  - Lulus: [x]

### Belum bisa diuji
mengalami hal yang sama. Perbaikannya: abaikan isi blok berpagar saat mencari judul, atau utamakan baris berawalan ## Uji:. Berkasnya sudah ada di chat, jadi bisa dikerjakan bila kamu mau (ini mengubah perilaku parser, jadi saya tunggu konfirmasi).

## Uji: Perbaikan judul paket di extractMeta
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint
  - Hasil benar: keduanya selesai tanpa error
  - Lulus: [x]
2. Kata judul uji di tengah baris kode tidak jadi judul
  - Langkah: di Orkestrator tempel jawaban buatan: satu header ### [bot] src/lib/contoh.ts, pagar kode berisi satu baris const a = "Satu judul: ## Uji: palsu, sisi bot";, pagar penutup, lalu baris ## Uji: Paket asli, sisi bot, lalu satu uji lengkap (judul, Langkah, Hasil benar, Lulus kosong)
  - Hasil benar: nama paket yang dipakai Orkestrator adalah "Paket asli", bukan potongan dengan kata "palsu"
  - Lulus: [x]
3. Baris di awal baris di dalam pagar kalah dari judul di luar pagar
  - Langkah: tempel jawaban buatan dengan blok kode berisi satu baris rata kiri Uji: palsu (tanpa awalan lain), lalu di luar pagar baris ## Uji: Paket asli, sisi bot dan satu uji lengkap
  - Hasil benar: nama paket "Paket asli"
  - Lulus: [x]
4. Catatan belum bisa diuji dari kode tidak ikut
  - Langkah: tempel jawaban buatan dengan blok kode yang memuat teks "belum bisa diuji" diikuti titik dua dan kata palsu di tengah baris kode, lalu di luar pagar satu baris catatan berawalan kata belum bisa diuji dan titik dua, isinya "koneksi asli"
  - Hasil benar: catatan belum bisa diuji yang terbaca adalah "koneksi asli"
  - Lulus: [x]
5. Tanpa catatan belum bisa diuji
  - Langkah: tempel jawaban buatan yang tidak punya baris catatan itu di luar pagar, dengan kode yang memuat kata itu di tengah baris
  - Hasil benar: catatan belum bisa diuji kosong
  - Lulus: [x]
6. Format lama tanpa kode tetap terbaca
  - Langkah: tempel jawaban sederhana tanpa blok kode: ## Uji: Paket sederhana, sisi bot lalu dua uji lengkap
  - Hasil benar: nama paket "Paket sederhana", jumlah uji 2, nomor dan judul uji sama seperti sebelum perubahan
  - Lulus: [x]
7. Tanpa judul sama sekali
  - Langkah: tempel jawaban yang hanya berisi satu blok file berheader tanpa catatan uji
  - Hasil benar: nama paket kembali ke "Batch Uji Terbaru", file tetap terdeteksi di daftar Terapkan
  - Lulus: [x]
8. Deteksi file, seed, dan sisi tidak berubah
  - Langkah: tempel jawaban lengkap Paket 7 (header file, blok powershell, catatan uji dengan judul sisi bot)
  - Hasil benar: jumlah file di daftar Terapkan sama seperti sebelumnya, uji masuk ke tab repo bot, dan nama paket sesuai judul asli
  - Lulus: [x]

## Uji: Sinkron aturan prompt
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint
  - Hasil benar: keduanya selesai tanpa error
  - Lulus: [x]
2. Tombol Sinkron tampil
  - Langkah: buka http://localhost:4000/prompt, lihat kartu "Prompt tersimpan"
  - Hasil benar: tiap target punya tombol Sinkron di samping Salin dan Hapus; tombol Salin, Hapus, dan Salin semua tetap berfungsi
  - Lulus: [x]
3. Pratinjau tanpa menulis
  - Langkah: catat tanggal ubah berkas prompts/BOT.md, tekan Sinkron pada target BOT (project aktif memuat repo bot), lalu lihat tanggal ubah lagi
  - Hasil benar: kartu "Sinkron aturan: BOT" muncul dengan daftar bagian 5, 6, 6a, 6b, 6c, 7, dan 10 beserta status; tanggal ubah berkas tidak berubah; tidak ada checkbox yang tercentang
  - Lulus: [x]
4. Selisih bagian 6b
  - Langkah: pada pratinjau BOT, buka "Lihat selisih" di bagian 6b
  - Hasil benar: bagian 6b berstatus Beda, dan baris tambahan (+) memuat kata minta-berkas
  - Lulus: [x]
5. Menerapkan satu bagian
  - Langkah: centang hanya bagian 6b, tekan Terapkan, lalu bandingkan prompts/BOT.md dengan berkas cadangan terbaru di prompt-backups/
  - Hasil benar: muncul pesan sukses berisi nama cadangan; hanya bagian 6b yang berbeda antara berkas baru dan cadangan
  - Lulus: [x]
6. Bagian yang dilewati utuh
  - Langkah: dari perbandingan uji 5, periksa bagian 11, 9a, 9b, CHANGELOG, dan 8
  - Hasil benar: kelimanya persis sama dengan cadangan
  - Lulus: [x]
7. Sinkron ulang
  - Langkah: tekan Sinkron pada BOT lagi
  - Hasil benar: bagian 6b berstatus Sama dan checkbox-nya mati; bagian lain yang tidak dicentang di uji 5 tetap berstatus sebelumnya
  - Lulus: [x]
8. Pilih semua yang beda
  - Langkah: pada pratinjau yang masih punya bagian Beda, tekan "Pilih semua yang beda", lalu Terapkan
  - Hasil benar: semua bagian Beda tercentang, hanya bagian itu yang ditulis, dan setelah itu Sinkron ulang menampilkan semuanya Sama
  - Lulus: [x]
9. Target bukan repo di project aktif
  - Langkah: pilih tab project Usahaku Store di halaman lain, buka /prompt, tekan Sinkron pada BOT
  - Hasil benar: muncul pesan galat yang menyebut BOT bukan repo di project aktif dan menyuruh pindah tab; berkas prompt tidak berubah
  - Lulus: [x]
10. Tab berpindah antara pratinjau dan Terapkan
  - Langkah: buka pratinjau BOT dan centang satu bagian, di jendela browser lain pindah tab project aktif, lalu tekan Terapkan di jendela pertama
  - Hasil benar: muncul pesan bahwa tab aktif sudah berpindah, dan berkas prompt tidak berubah
  - Lulus: [x]
11. Bagian yang hilang ditambahkan di urutan yang benar
  - Langkah: salin dulu prompts/BOT.md sebagai cadangan pribadi, hapus seluruh bagian 10 dari berkas itu, tekan Sinkron BOT, centang bagian 10, Terapkan
  - Hasil benar: bagian 10 berstatus Belum ada sebelum diterapkan, lalu muncul kembali di antara bagian 9 dan bagian 11 (tidak di antara 7 dan 8)
  - Lulus: [x]
12. Fitur lain tidak terganggu
  - Langkah: tempel satu blok prompt-update kecil di kartu Update lalu Periksa; tekan Salin BOT
  - Hasil benar: Periksa menampilkan hasil seperti biasa, dan Salin BOT menyalin isi prompt terbaru
  - Lulus: [x]

## Uji: Tugas per project
### BOT
1. Typecheck lulus
  - Langkah: jalankan npm run typecheck di folder D:\Project\my-ai-bots-ui
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
2. Lint lulus
  - Langkah: jalankan npm run lint
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
3. Halaman Tugas terbuka dan kosong
  - Langkah: buka http://localhost:4000/tasks pada project yang belum punya tugas
  - Hasil benar: menu "Tugas" tampil dan aktif di header, bilah tab project tampil, daftar menampilkan "Belum ada tugas di project ini."
  - Lulus: [x]
4. Tempel blok berlabel tugas
  - Langkah: tempel teks berikut (termasuk pagar) lalu klik "Tambah dari tempelan". Isinya blok berlabel tugas dengan tiga baris: - Buat halaman login | tinggi | form email dan kata sandi, - Rapikan tabel, - Tulis dokumentasi | rendah
  - Hasil benar: pesan "3 tugas ditambahkan.", tiga tugas tampil dengan prioritas Tinggi, Sedang, Rendah, deskripsi hanya di tugas pertama, kolom tempel dikosongkan, dan berkas bot-tasks/<idTab>.json terbentuk
  - Lulus: [x]
5. Tempel ulang tidak membuat tugas ganda
  - Langkah: tempel lagi teks yang sama persis
  - Hasil benar: pesan "Tidak ada tugas baru: 3 dilewati", daftar tetap 3 tugas
  - Lulus: [x]
6. Tempel salinan layar tanpa pagar
  - Langkah: tempel dua baris biasa tanpa pagar: - Tambah filter tanggal | tinggi dan - Perbaiki warna tombol
  - Hasil benar: kedua tugas ditambahkan, prioritas Tinggi dan Sedang
  - Lulus: [x]
7. Teks tanpa butir ditolak
  - Langkah: tempel kalimat biasa tanpa tanda minus lalu klik "Tambah dari tempelan"
  - Hasil benar: pesan merah "Tidak ada tugas terbaca...", daftar tidak berubah
  - Lulus: [x]
8. Ubah status dan prioritas bertahan setelah muat ulang
  - Langkah: ubah status satu tugas ke Selesai dan prioritas tugas lain ke Tinggi, lalu muat ulang halaman
  - Hasil benar: tugas selesai bercoret dan abu-abu, pencacah "1 dari 6 selesai", prioritas tetap Tinggi setelah muat ulang
  - Lulus: [x]
9. Tambah satu tugas manual
  - Langkah: ketik judul di kolom "Atau ketik satu tugas", pilih prioritas, tekan Enter
  - Hasil benar: tugas muncul di daftar, kolom judul dikosongkan
  - Lulus: [x]
10. Saring, hapus, dan bersihkan yang selesai
  - Langkah: klik filter "Selesai", hapus satu tugas dengan ikon tempat sampah, lalu klik "Bersihkan yang selesai" dan setujui konfirmasi
  - Hasil benar: filter hanya menampilkan yang selesai, tugas terhapus, dan setelah dibersihkan tidak ada lagi tugas berstatus Selesai
  - Lulus: [x]
11. Daftar tugas terpisah per tab project
  - Langkah: tekan tombol tambah tab project, buka /tasks pada tab baru, lalu kembali ke tab lama
  - Hasil benar: tab baru kosong, tab lama tetap berisi tugasnya, dan ada berkas bot-tasks/<idTab>.json terpisah
  - Lulus: [x]
12. Penjaga di API
  - Langkah: di PowerShell kirim Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/tasks -ContentType 'application/json' -Body '{"action":"list","tabId":"../x"}', lalu ulangi dengan tabId p-zzzzzzzz
  - Hasil benar: yang pertama dijawab 400 "Id tab tidak valid", yang kedua 404 "Tab tidak ditemukan", tidak ada berkas baru di bot-tasks/
  - Lulus: [x]
13. Sinkron membawa aturan tugas ke prompt yang sudah ada
  - Langkah: buka halaman Prompt, tekan Sinkron untuk target BOT, centang bagian 6b, terapkan
  - Hasil benar: bagian 6b tampil "beda" dengan satu butir baru soal blok tugas, setelah diterapkan ada cadangan dan bagian 11 tidak berubah
  - Lulus: [x]
14. Template prompt repo baru memuat aturan tugas
  - Langkah: buat prompt repo baru lewat Pengaturan, lihat bagian 6b
  - Hasil benar: ada butir "Bila saya meminta daftar tugas..." tepat sebelum butir daftar bagian prompt yang akan diupdate
  - Lulus: [x]

## Uji: Catatan tugas
### BOT
1. Typecheck dan lint bersih
  - Langkah: jalankan npm run typecheck, lalu npm run lint
  - Hasil benar: keduanya selesai tanpa error
  - Lulus: [x]
2. Tempel blok empat kolom
  - Langkah: di halaman Tugas, tempel blok berlabel tugas berisi - Buat login | tinggi | form email | kirim: src/lib/auth.ts, src/app/login/page.tsx, lalu klik Tambah dari tempelan
  - Hasil benar: tugas masuk dengan prioritas Tinggi, deskripsi "form email", dan baris "Catatan: kirim: src/lib/auth.ts, src/app/login/page.tsx" tampil di bawahnya
  - Lulus: [x]
3. Blok tiga kolom lama tetap terbaca
  - Langkah: tempel - Rapikan tabel | rendah | ganti warna header lalu tambahkan
  - Hasil benar: tugas masuk, prioritas Rendah, deskripsi terisi, tidak ada baris Catatan
  - Lulus: [x]
4. Prioritas dikosongkan tetapi catatan diisi
  - Langkah: tempel - Cek log | | baca error terakhir | kirim: logs/app.log lalu tambahkan
  - Hasil benar: prioritas Sedang, deskripsi "baca error terakhir", catatan "kirim: logs/app.log"
  - Lulus: [x]
5. Ketik satu tugas dengan catatan
  - Langkah: isi judul "Uji manual", isi catatan "kirim src/a.ts", klik Tambah
  - Hasil benar: tugas masuk dengan catatan tadi, lalu isian judul dan catatan kosong kembali
  - Lulus: [x]
6. Ubah catatan di daftar
  - Langkah: klik ikon pensil pada satu tugas, ubah teks, klik Simpan, lalu muat ulang halaman
  - Hasil benar: editor tertutup, catatan baru tampil, dan tetap ada setelah dimuat ulang
  - Lulus: [x]
7. Batal mengubah catatan
  - Langkah: klik ikon pensil, ketik sesuatu, klik Batal
  - Hasil benar: editor tertutup dan catatan lama tidak berubah
  - Lulus: [x]
8. Kosongkan catatan
  - Langkah: klik pensil, hapus seluruh teks, klik Simpan
  - Hasil benar: baris Catatan hilang dari tugas itu
  - Lulus: [x]
9. Berkas tugas lama tanpa catatan
  - Langkah: pakai tab yang bot-tasks/<idTab>.json-nya dibuat sebelum paket ini, lalu buka halaman Tugas
  - Hasil benar: semua tugas lama tampil normal tanpa catatan, tanpa error
  - Lulus: [x]
10. Fitur lama tidak rusak
  - Langkah: ubah status dan prioritas, hapus satu tugas, tambahkan tugas berjudul sama, klik Bersihkan yang selesai
  - Hasil benar: semuanya berjalan seperti sebelumnya, judul sama dilewati, catatan tugas lain tidak ikut berubah
  - Lulus: [x]
11. Sinkron membawa format baru ke prompt tersimpan
  - Langkah: di halaman Prompt, buka kartu Sinkron untuk target BOT
  - Hasil benar: bagian 6b tampil berstatus beda dengan butir tugas berkolom catatan; setelah dicentang dan diterapkan, bagian 6b di prompt BOT memuat format empat kolom, cadangan dibuat, dan bagian 11 tidak berubah
  - Lulus: [x]


### Uji: Salin tugas, sisi bot
1.  Salin satu tugas
    - Langkah: Buka http://localhost:4000/tasks, pilih project yang punya tugas lengkap (prioritas, deskripsi, catatan). Klik ikon salin di satu tugas, lalu tempel ke editor teks.
    - Hasil benar: Ikon berubah menjadi centang sekitar 2 detik. Hasil tempel satu baris - judul | prioritas | deskripsi | catatan sesuai isi tugas.
    - Lulus: [x]
2.  Salin tugas tanpa deskripsi dan catatan
    - Langkah: Tambah tugas hanya dengan judul, lalu salin tugas itu.
    - Hasil benar: Hasil tempel - judul | sedang, tanpa tanda | berlebih di ujung.
    - Lulus: [x]
3.  Salin tugas dengan catatan saja
    - Langkah: Tambah tugas dengan judul dan catatan tanpa deskripsi, lalu salin.
    - Hasil benar: Hasil tempel - judul | sedang | | catatan. Bila ditempel ke kartu tempel, catatan masuk kolom catatan, bukan deskripsi.
    - Lulus: [x]
4.  Karakter khusus diamankan
    - Langkah: Ubah catatan satu tugas menjadi dua baris dan berisi tanda |, lalu salin tugas itu.
    - Hasil benar: Hasil tempel tetap satu baris, tanda | di isi catatan menjadi /, dan baris baru menjadi spasi.
    - Lulus: [x]
5.  Salin semua mengikuti filter
    - Langkah: Pilih filter "Selesai", klik "Salin semua", lalu tempel. Ulangi dengan filter "Semua".
    - Hasil benar: Tempelan pertama hanya berisi tugas berstatus selesai, tempelan kedua semua tugas. Keduanya dibungkus pagar berlabel tugas, dan angka di tombol sama dengan jumlah tugas yang tampil.
    - Lulus: [x]
6.  Tombol Salin semua nonaktif bila kosong
    - Langkah: Pilih filter yang tidak punya tugas, atau buka project tanpa tugas.
    - Hasil benar: Tombol "Salin semua (0)" nonaktif.
    - Lulus: [x]
7.  Hasil salinan bisa ditempel balik
    - Langkah: Salin semua dari project A, buka tab project B yang kosong, tempel di kartu tempel lalu impor.
    - Hasil benar: Semua tugas masuk dengan judul, prioritas, deskripsi, dan catatan yang sama. Status semuanya "Belum".
    - Lulus: [x]
8.  Gagal menyalin
    - Langkah: Blokir izin clipboard untuk situs ini di pengaturan browser, lalu klik salah satu tombol salin.
    - Hasil benar: Muncul tulisan "Gagal menyalin" sekitar 2 detik, tidak ada error yang merusak halaman.
    - Lulus: [x]
## Uji: Tema gelap dan terang
### BOT
1. Tema gelap tetap default
  - Langkah: Hapus kunci bot-theme di localStorage (DevTools, Application), muat ulang http://localhost:4000.
  - Hasil benar: Halaman tampil gelap dengan warna dasar sama seperti sebelumnya, ada kisi tipis dan cahaya di latar, tombol matahari muncul di header sebelah Pengaturan.
  - Lulus: [x]
2. Tombol ganti tema
  - Langkah: Klik tombol matahari, lalu klik lagi.
  - Hasil benar: Klik pertama mengubah seluruh halaman jadi terang (tombol berganti jadi bulan), klik kedua kembali gelap. Tidak ada teks yang hilang atau tak terbaca di header, kartu, dan kolom isian.
  - Lulus: [x]
3. Pilihan tema tersimpan tanpa kedipan
  - Langkah: Pilih tema terang, muat ulang halaman beberapa kali, lalu buka halaman lain lewat menu.
  - Hasil benar: Tema terang langsung tampil sejak awal tanpa kedip gelap lebih dulu, dan tetap terang di semua halaman. Nilai bot-theme di localStorage adalah light.
  - Lulus: [x]
4. Semua halaman terbaca di tema terang
  - Langkah: Dalam tema terang, buka Orkestrator, Postman, Database, Salin berkas, Tugas, dan Prompt. Perhatikan lencana, status lulus/gagal, teks abu, dan blok kode.
  - Hasil benar: Semua teks terbaca jelas, tidak ada kotak hitam atau putih yang janggal, dan warna lulus (hijau), gagal (merah), serta peran repo tetap bisa dibedakan.
  - Lulus: [x]
5. Tampilan komponen dasar
  - Langkah: Di kedua tema, arahkan kursor ke tombol utama, kartu, dan tab project, lalu klik kolom isian.
  - Hasil benar: Tombol utama bergradasi dan sedikit terangkat saat disorot, kartu berbingkai aksen saat disorot, tab aktif punya garis gradasi di atas, kolom isian punya cincin fokus lembut.
  - Lulus: [x]
6. Perilaku lama tidak berubah
  - Langkah: Klik Pengaturan, tambah tab project, klik dua kali untuk ganti nama, lalu tutup tab itu. Pindah antar tab.
  - Hasil benar: Semuanya berjalan seperti sebelumnya (laci pengaturan terbuka, ganti nama dengan Enter/Escape, konfirmasi saat menutup).
  - Lulus: [x]
7. Tombol tema bisa lewat keyboard
  - Langkah: Tekan Tab sampai tombol tema terfokus, lalu tekan Enter atau Spasi.
  - Hasil benar: Tombol punya cincin fokus yang jelas, tema berganti, dan nama tombol (hover atau pembaca layar) berbunyi "Ganti ke tema terang" atau "Ganti ke tema gelap" sesuai keadaan.
  - Lulus: [x]

## Uji: Halaman Buat prompt
### BOT
1. Menu Buat prompt tampil
  - Langkah: Jalankan npm run dev, buka http://localhost:4000, lihat menu di header.
  - Hasil benar: Ada menu "Buat prompt" setelah "Prompt". Bila diklik, halaman /buat-prompt terbuka dan menu itu tersorot.
  - Lulus: [x]
2. Tombol prompt sama dengan halaman Prompt
  - Langkah: Buka halaman Prompt dan catat target yang sudah diimpor (misalnya BE, BE-OLD). Lalu buka /buat-prompt.
  - Hasil benar: Kartu "Salin prompt" menampilkan tombol untuk target yang sama, yaitu hanya yang isinya tidak kosong. Bila targetnya lebih dari satu, ada tombol "Semua".
  - Lulus: [x]
3. Klik tombol menyalin isi prompt
  - Langkah: Klik tombol BE, lalu tempel (Ctrl+V) di editor teks. Ulangi dengan tombol "Semua".
  - Hasil benar: Muncul pesan hijau "Prompt BE disalin." dan isi yang tertempel sama dengan prompt BE di halaman Prompt. Tombol "Semua" menyalin semua prompt, dipisah garis ====.
  - Lulus: [x]
4. Salin berkas di halaman yang sama
  - Langkah: Di kartu Salin berkas, ketik satu path berkas yang ada di repo, pilih repo, klik baca, lalu salin.
  - Hasil benar: Berkas terbaca di daftar kanan, dan hasil salinannya berformat ### [tag] path diikuti blok kode. Hasilnya sama dengan halaman /salin.
  - Lulus: [x]
5. Daftar tugas yang belum dikerjakan
  - Langkah: Siapkan tugas berstatus belum, dikerjakan, dan selesai di halaman Tugas, lalu buka /buat-prompt.
  - Hasil benar: Hanya tugas berstatus "belum" yang tampil, dengan prioritas tinggi di atas. Catatan tugas ikut tampil.
  - Lulus: [x]
6. Tombol Mulai dan Selesai
  - Langkah: Klik "Mulai" pada satu tugas, lalu klik "Selesai" pada tugas lain. Buka halaman Tugas untuk memeriksa.
  - Hasil benar: Kedua tugas hilang dari daftar di /buat-prompt. Di halaman Tugas, statusnya masing-masing "Dikerjakan" dan "Selesai".
  - Lulus: [x]
7. Pindah tab project
  - Langkah: Buat atau pilih tab project lain di bilah tab pada /buat-prompt.
  - Hasil benar: Tugas dan hasil baca berkas diganti sesuai project yang dipilih, tanpa sisa data project sebelumnya.
  - Lulus: [x]
8. Prompt kosong
  - Langkah: Gunakan project yang belum punya prompt yang diimpor, lalu buka /buat-prompt.
  - Hasil benar: Muncul teks "Belum ada prompt yang diimpor" dengan tautan ke halaman Prompt, tanpa tombol salin.
  - Lulus: [x]

## Uji: Perbaikan susunan Buat prompt
### BOT
1. Kartu Salin berkas di atas daftar tugas
  - Langkah: Buka /buat-prompt pada project yang daftar tugas belum-nya panjang.
  - Hasil benar: Kartu Salin berkas muncul tepat di bawah kartu Salin prompt, di atas "Tugas belum dikerjakan", tanpa perlu scroll melewati daftar tugas.
  - Lulus: [x]
2. Tugas pindah ke kartu dikerjakan
  - Langkah: Klik "Mulai" pada satu tugas di kartu "Tugas belum dikerjakan".
  - Hasil benar: Tugas hilang dari kartu belum dikerjakan dan muncul di kartu "Tugas dikerjakan" (kolom kanan atas) dengan deskripsi dan catatannya. Di halaman Tugas statusnya "Dikerjakan".
  - Lulus: [x]
3. Selesai dari kartu dikerjakan
  - Langkah: Klik "Selesai" pada satu tugas di kartu "Tugas dikerjakan".
  - Hasil benar: Tugas hilang dari kartu itu. Di halaman Tugas statusnya "Selesai".
  - Lulus: [x]
4. Kembalikan ke belum
  - Langkah: Klik "Kembalikan" pada satu tugas di kartu "Tugas dikerjakan".
  - Hasil benar: Tugas pindah lagi ke kartu "Tugas belum dikerjakan". Di halaman Tugas statusnya "Belum".
  - Lulus: [x]
5. Kartu dikerjakan kosong
  - Langkah: Gunakan project yang tidak punya tugas berstatus dikerjakan.
  - Hasil benar: Kartu "Tugas dikerjakan" menampilkan "Belum ada tugas yang sedang dikerjakan." dan penghitung "0 tugas".
  - Lulus: [x]
6. Salin berkas dan pindah tab masih jalan
  - Langkah: Baca dan salin satu berkas lewat kartu Salin berkas yang baru dipindah, lalu pindah ke tab project lain.
  - Hasil benar: Salinan berformat ### [tag] path diikuti blok kode. Setelah pindah tab, tugas dan hasil baca berkas diganti sesuai project yang dipilih.
  - Lulus: [x]

## Uji: salin tugas di kartu Tugas dikerjakan
### BOT
1. Typecheck dan lint
  - Langkah: jalankan npm run typecheck, lalu npm run lint.
  - Hasil benar: keduanya selesai tanpa error. Tidak ada impor yang hilang di TaskListCard.tsx setelah fungsi salin dipindah.
  - Lulus: [x]
2. Tombol Salin semua di kartu Tugas dikerjakan
  - Langkah: buka http://localhost:4000/buat-prompt, pastikan ada dua tugas atau lebih berstatus Dikerjakan (satu punya deskripsi dan catatan), klik "Salin semua", lalu tempel di editor teks.
  - Hasil benar: isinya satu blok berlabel tugas, satu baris per tugas berbentuk - judul | prioritas | deskripsi | catatan, urutannya mengikuti kartu (tinggi, sedang, rendah). Tombol berubah jadi "Tersalin" sekitar 2 detik. Tugas berstatus Belum atau Selesai tidak ikut.
  - Lulus: [x]
3. Ikon salin per tugas
  - Langkah: klik ikon salin di satu tugas dikerjakan, lalu tempel di editor teks.
  - Hasil benar: isinya satu baris - judul | prioritas | deskripsi | catatan tanpa pagar. Kolom kosong di ujung dibuang. Ikon berubah jadi centang sekitar 2 detik.
  - Lulus: [x]
4. Karakter khusus diamankan
  - Langkah: ubah satu tugas dikerjakan di halaman Tugas supaya catatannya berisi tanda | dan dua baris, lalu salin dari kartu Tugas dikerjakan.
  - Hasil benar: tanda | di isi menjadi /, baris baru menjadi spasi, dan hasilnya tetap satu baris.
  - Lulus: [x]
5. Ditempel balik ke halaman Tugas
  - Langkah: salin semua dari kartu Tugas dikerjakan, buka /tasks, tempel di kartu tempel, lalu proses.
  - Hasil benar: dibaca tanpa error. Judul yang sudah ada dilewati, jadi tidak ada tugas ganda.
  - Lulus: [x]
6. Kartu kosong
  - Langkah: pindahkan semua tugas dikerjakan ke Selesai atau Kembalikan.
  - Hasil benar: tombol "Salin semua (0)" nonaktif dan pesan "Belum ada tugas yang sedang dikerjakan." tampil.
  - Lulus: [x]
7. Clipboard ditolak
  - Langkah: di DevTools, blokir izin clipboard untuk halaman ini, lalu klik "Salin semua".
  - Hasil benar: muncul pesan "Gagal menyalin" yang hilang sendiri, dan tombol tidak berubah jadi "Tersalin".
  - Lulus: [x]
8. Salin di halaman Tugas tetap sama
  - Langkah: buka /tasks, klik "Salin semua" dengan filter Dikerjakan, lalu klik ikon salin di satu tugas.
  - Hasil benar: hasilnya sama persis seperti sebelum perubahan (blok tugas empat kolom, dan satu baris untuk ikon per tugas).
  - Lulus: [x]

## Uji: Tombol Play dan sinkron prompt
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error TypeScript
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error ESLint
  - Lulus: [x]
3. Play pada perintah yang berhasil menandai Lulus
  - Langkah: Di Orkestrator, tempel catatan uji yang satu uji-nya punya baris Langkah berisi hanya perintah npm run typecheck dalam tanda backtick. Pilih tab repo bot, klik Play pada uji itu.
  - Hasil benar: Tombol Play muncul. Terminal menampilkan "[Uji #1 - LULUS]" beserta log perintah, dan kotak Lulus pada uji itu menyala.
  - Lulus: [x]
4. Play pada perintah yang gagal menandai Gagal
  - Langkah: Tempel catatan uji yang baris Langkah-nya berisi hanya perintah npm run skrip-yang-tidak-ada dalam tanda backtick, lalu klik Play.
  - Hasil benar: Terminal menampilkan "[Uji #1 - GAGAL]" dengan pesan npm bahwa skrip tidak ada, dan kotak Gagal menyala.
  - Lulus: [x]
5. Perintah server dan Langkah campuran tidak bisa di-Play
  - Langkah: Tempel tiga uji: Langkah pertama perintah npm run dev dalam backtick, Langkah kedua perintah php artisan serve dalam backtick, Langkah ketiga kalimat "Buka halaman lalu jalankan perintah npm run lint dalam backtick dan cek hasilnya".
  - Hasil benar: Ketiga uji menampilkan pesan merah alasan penolakan, tombol Play nonaktif, dan tidak ada proses baru yang berjalan.
  - Lulus: [x]
6. Server menolak perintah terlarang yang dikirim langsung
  - Langkah: Di PowerShell jalankan Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/test-runner -ContentType 'application/json' -Body '{"mode":"TEST","repoId":"bot","commands":["npm run dev"]}', lalu ulangi dengan commands berisi "npm install".
  - Hasil benar: Kedua panggilan ditolak dengan kode 400 dan pesan alasan; tidak ada proses yang dijalankan.
  - Lulus: [x]
7. Sinkron bagian 11 prompt BOT hanya mengganti format update prompt
  - Langkah: Buka http://localhost:4000/prompt, pilih tab project BOT, tekan Sinkron pada target BOT, lihat selisih bagian 11, pilih bagian 11 dan 6c, lalu Terapkan.
  - Hasil benar: Bagian 11 berstatus Beda dan selisihnya hanya baris dari "- Alur kerja:" ke bawah. Setelah Terapkan, butir "Blok prompt-update untuk repo ini memakai target: BOT" masih ada di atas, bagian 11 di bawahnya sama dengan prompt BE, dan bagian 6c memuat butir tentang tombol Play.
  - Lulus: [x]
8. Sinkron prompt BE: bagian 11 sama dan versi tidak berubah
  - Langkah: Pindah ke tab project Usahaku Store, buka /prompt, tekan Sinkron pada target BE, lalu pilih hanya bagian 6c dan Terapkan.
  - Hasil benar: Bagian 11 dan 6b berstatus Sama. Setelah Terapkan, catatan "Kirim struktur tabel dari db_usahaku..." di bagian 11 masih utuh, dan header menjadi "Versi: 1.6 | Diperbarui: 2026-12-03" (tanggal berubah dari 2026-12-02, versi tetap).
  - Lulus: [x]

### Belum bisa diuji
pembaruan Versi otomatis dari entri CHANGELOG lewat prompt-update baru terbukti saat entri v2.9 ditempel setelah hasil uji paket ini masuk.

## Uji: Perbaikan akhir-update bocor
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error TypeScript
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error ESLint
  - Lulus: [x]
3. Blok berpagar tidak lagi membawa akhir-update
  - Langkah: Di halaman Prompt, tempel blok prompt-update berpagar dengan target BOT, bagian 9b, aksi sisip-akhir, isi satu butir "- uji akhir-update | Dikerjakan: [ ] Diuji: [ ]", dan baris akhir-update sebelum pagar penutup. Tekan Periksa saja, jangan Terapkan.
  - Hasil benar: Selisih hanya menampilkan satu baris "+ - uji akhir-update ..." tanpa baris "+ akhir-update".
  - Lulus: [x]
4. Jalur salinan layar tanpa pagar tetap bersih
  - Langkah: Tempel blok yang sama tanpa pagar (baris prompt-update, lalu target dan seterusnya, lalu baris akhir-update sendirian). Tekan Periksa.
  - Hasil benar: Hasil sama dengan uji 3, tanpa baris "+ akhir-update".
  - Lulus: [x]
5. Tiga baris nyasar terhapus
  - Langkah: Tempel tiga blok hapus-butir di bawah (bagian 9a, 9b, changelog), tekan Periksa lalu Terapkan, lalu buka prompts/BOT.md dan cari baris yang hanya berisi akhir-update.
  - Hasil benar: Ketiganya berstatus Siap. Setelah Terapkan tidak ada baris yang hanya berisi akhir-update di 9a, 9b, dan CHANGELOG. Kalimat "penutup `akhir-update`" di entri v1.9 dan butir di bagian 11 tetap ada.
  - Lulus: [x]

## Uji: Tombol salin hasil uji
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. Tombol nonaktif sebelum ada uji yang ditandai
  - Langkah: Buka http://localhost:4000, tempel jawaban AI yang berisi catatan uji, jangan tandai apa pun.
  - Hasil benar: tombol "Salin hasil uji" tidak bisa diklik. Setelah satu uji ditandai Lulus atau Gagal, tombol aktif.
  - Lulus: [x]
4. Salin saat semua lulus
  - Langkah: Klik "Tandai semua lulus", lalu klik "Salin hasil uji" dan tempel ke editor teks.
  - Hasil benar: tempelan berbentuk `Hasil uji <paket>:` lalu `- BOT: 1 sampai N lulus.` tanpa baris "Belum dicek".
  - Lulus: [x]
5. Salin saat ada yang gagal
  - Langkah: Tandai uji nomor 2 Gagal dan lainnya Lulus, lalu salin dan tempel.
  - Hasil benar: ada baris `- BOT: gagal di nomor 2.` diikuti satu baris berisi nomor dan judul uji 2.
  - Lulus: [x]
6. Uji yang belum ditandai disebut
  - Langkah: Tandai hanya sebagian uji, lalu salin dan tempel.
  - Hasil benar: ada baris "Belum dicek: nomor ..." berisi nomor yang belum disentuh.
  - Lulus: [x]
7. Hasil Play ikut tersalin
  - Langkah: Klik Play pada satu uji berperintah, tunggu selesai, lalu salin dan tempel.
  - Hasil benar: status uji itu (lulus atau gagal) tercermin di tempelan.
  - Lulus: [x]
8. Tombol Catat hasil tidak berubah
  - Langkah: Klik "Catat hasil" setelah menandai beberapa uji.
  - Hasil benar: catatan masih ditulis ke berkas log seperti sebelumnya, uji yang belum ditandai tetap dicatat lulus.
  - Lulus: [x]

## Uji: Tombol salin hasil uji
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. Tombol nonaktif sebelum ada uji yang ditandai
  - Langkah: Buka http://localhost:4000, tempel jawaban AI yang berisi catatan uji, jangan tandai apa pun.
  - Hasil benar: tombol "Salin hasil uji" tidak bisa diklik. Setelah satu uji ditandai Lulus atau Gagal, tombol aktif.
  - Lulus: [x]
4. Salin saat semua lulus
  - Langkah: Klik "Tandai semua lulus", lalu klik "Salin hasil uji" dan tempel ke editor teks.
  - Hasil benar: tempelan berbentuk `Hasil uji <paket>:` lalu `- BOT: 1 sampai N lulus.` tanpa baris "Belum dicek".
  - Lulus: [x]
5. Salin saat ada yang gagal
  - Langkah: Tandai uji nomor 2 Gagal dan lainnya Lulus, lalu salin dan tempel.
  - Hasil benar: ada baris `- BOT: gagal di nomor 2.` diikuti satu baris berisi nomor dan judul uji 2.
  - Lulus: [x]
6. Uji yang belum ditandai disebut
  - Langkah: Tandai hanya sebagian uji, lalu salin dan tempel.
  - Hasil benar: ada baris "Belum dicek: nomor ..." berisi nomor yang belum disentuh.
  - Lulus: [x]
7. Hasil Play ikut tersalin
  - Langkah: Klik Play pada satu uji berperintah, tunggu selesai, lalu salin dan tempel.
  - Hasil benar: status uji itu (lulus atau gagal) tercermin di tempelan.
  - Lulus: [x]
8. Tombol Catat hasil tidak berubah
  - Langkah: Klik "Catat hasil" setelah menandai beberapa uji.
  - Hasil benar: catatan masih ditulis ke berkas log seperti sebelumnya, uji yang belum ditandai tetap dicatat lulus.
  - Lulus: [x]

## Uji: Isi 7a dan deteksi gaya UI
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error.
  - Lulus: [x]
3. Lima blok prompt-update bisa diterapkan
  - Langkah: Di halaman Prompt target BOT, tempel kelima blok di atas satu per satu lalu terapkan.
  - Hasil benar: semua berstatus Siap, bukan Manual, dan setelah diterapkan bagian 7a berisi tiga butir yang sudah diisi tanpa kalimat "Belum diisi" dan tanpa baris `- Gaya UI: tidak ada`.
  - Lulus: [x]
4. Bagian lain tidak ikut berubah
  - Langkah: Buka prompt BOT tersimpan, lihat bagian 7, 7b, 8, 9b, dan 11, serta baris `akhir-update`.
  - Hasil benar: bagian lain sama seperti sebelumnya, tidak ada baris `akhir-update` yang nyasar di 7a, dan tanggal `Diperbarui` berganti hari ini sementara versi tetap 2.11.
  - Lulus: [x]
5. Sinkron tidak menimpa isi 7a
  - Langkah: Klik Sinkron pada target BOT.
  - Hasil benar: 7a dan 7b berstatus sama, dan isi 7a yang baru diisi tetap utuh.
  - Lulus: [x]
6. Prompt FE baru memuat baris deteksi
  - Langkah: Buat prompt untuk repo frontend yang memakai Tailwind dan punya folder `components/ui/` (misalnya repo BOT ini dengan nama berkas prompt baru), lalu lihat bagian 7a hasilnya.
  - Hasil benar: ada satu baris "Terdeteksi otomatis oleh bot" yang menyebut Tailwind CSS, ikon lucide-react, dan komponen Button, Card, Field.
  - Lulus: [x]
7. Repo tanpa gaya UI tidak error
  - Langkah: Buat prompt untuk repo frontend tanpa `package.json` atau tanpa folder `components/ui/`, dan untuk satu repo backend.
  - Hasil benar: prompt FE jadi tanpa baris deteksi dan tetap memuat petunjuk `- Gaya UI: tidak ada`, prompt BE tidak punya 7a, dan tidak ada error.
  - Lulus: [x]

## Uji: Tab project di halaman Prompt
### BOT
1. Typecheck
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. Bilah tab tampil
  - Langkah: buka http://localhost:4000/prompt.
  - Hasil benar: bilah tab project muncul di atas header, sama seperti halaman Buat prompt, dan header menampilkan nama project serta chip repo.
  - Lulus: [x]
4. Daftar prompt per project
  - Langkah: di tab project A, lihat kartu Prompt tersimpan, lalu pindah ke tab project B.
  - Hasil benar: hanya prompt milik repo di project aktif yang tampil. Pindah tab memuat ulang daftar dan kartu Sinkron yang terbuka tertutup.
  - Lulus: [x]
5. Kotak centang semua project
  - Langkah: centang "Tampilkan prompt semua project", lalu klik "Salin semua".
  - Hasil benar: semua prompt tampil, termasuk target di luar project aktif. Setelah dicentang lagi, jumlah yang disembunyikan di label hilang. Bila tidak dicentang, "Salin semua" hanya menyalin prompt project aktif.
  - Lulus: [x]
6. Sinkron tetap jalan
  - Langkah: di tab project yang punya repo BOT, klik Sinkron pada prompt BOT, centang satu bagian, lalu Terapkan.
  - Hasil benar: bagian tertulis dengan cadangan, tanpa pesan error tab.
  - Lulus: [x]
7. Halaman Buat prompt tidak berubah
  - Langkah: buka http://localhost:4000/buat-prompt dan lihat tombol salin prompt per target.
  - Hasil benar: perilaku sama seperti sebelumnya.
  - Lulus: [x]

## Uji: Chrome terlihat untuk uji FE
### BOT
1. Typecheck lolos
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript
  - Lulus: [x]
2. Lint lolos
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint
  - Lulus: [x]
3. Chrome baru terbuka sendiri
  - Langkah: Tutup semua Chrome (jangan buka lewat bat), isi URL halaman uji repo frontend dengan `http://localhost:3000` atau `3001` (project FE yang sedang jalan), aktifkan fitur Chrome di Pengaturan, lalu klik "Tes di Chrome" pada satu uji di Orkestrator.
  - Hasil benar: jendela Chrome baru muncul, membuka halaman FE, klik terlihat pelan-pelan, dan jendela tetap terbuka setelah uji selesai. Log di terminal bot diawali "Chrome baru dibuka oleh bot".
  - Lulus: [x]
4. Uji kedua memakai jendela yang sama
  - Langkah: Tanpa menutup Chrome tadi, klik "Tes di Chrome" pada uji lain.
  - Hasil benar: tidak ada jendela baru, log diawali "Menggunakan Chrome yang dibuka bot sebelumnya".
  - Lulus: [x]
5. Jalur lama tetap jalan
  - Langkah: Tutup semua Chrome, buka lewat `Buka-Chrome-Bot.bat`, lalu klik "Tes di Chrome".
  - Hasil benar: bot memakai Chrome itu, log diawali "Menggunakan Chrome yang sudah terbuka".
  - Lulus: [x]

## Uji: Postman collection di kiri dan URL endpoint bisa diubah
### BOT
1. typecheck
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error tipe.
  - Lulus: [x]
2. lint
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. daftar collection di kiri
  - Langkah: Buka halaman Postman lalu lihat kolom kiri.
  - Hasil benar: Blok "Collection" di atas dan dropdown sudah tidak ada. Di kolom kiri ada daftar semua collection repo BE. Collection yang terbuka ditandai, dan daftar endpoint-nya ada tepat di bawah daftar itu.
  - Lulus: [x]
4. klik collection langsung membukanya
  - Langkah: Klik collection lain di daftar kiri tanpa menekan tombol Buka.
  - Hasil benar: Collection langsung terbuka, daftar endpoint berganti, dan panel detail kanan kembali ke petunjuk "Pilih endpoint" (pilihan endpoint lama tidak ikut terbawa).
  - Lulus: [x]
5. impor dan path manual tetap ada
  - Langkah: Buka panel "Impor atau path manual" di kolom kiri, lalu isi path collection yang ada dan tekan Buka.
  - Hasil benar: Collection terbuka. Panel ini tidak lagi punya dropdown pilihan collection.
  - Lulus: [x]
6. URL endpoint bisa diubah, bukan base_url
  - Langkah: Klik endpoint GET dengan query (mis. Cek slug), ubah nilai `slug` di kolom URL endpoint, lalu tekan Jalankan.
  - Hasil benar: Awalan `{{base_url}}` tampil terkunci di kiri kolom. Hanya path dan query yang bisa diketik. Baris URL terjemahan menampilkan URL baru, request terkirim ke URL baru, dan penanda "diubah" muncul.
  - Lulus: [x]
7. base_url tidak ada di daftar variabel endpoint
  - Langkah: Buka endpoint POST yang memakai `{{base_url}}` dan variabel lain seperti `{{email}}` di body.
  - Hasil benar: `base_url` tidak muncul di "Variabel di endpoint ini". Variabel lain seperti `email` tetap muncul dan bisa diubah.
  - Lulus: [x]
8. URL tersimpan ke collection
  - Langkah: Ubah URL satu endpoint, tekan Simpan, lalu tekan Muat ulang.
  - Hasil benar: URL baru tetap ada setelah muat ulang, penanda "diubah" hilang, dan endpoint lain tidak berubah.
  - Lulus: [x]
9. endpoint GET tidak mendapat body
  - Langkah: Ubah URL endpoint GET, tekan Simpan, lalu buka file collection-nya.
  - Hasil benar: Hanya `url` request itu yang berubah. Request tersebut tidak mendapat properti `body` baru.
  - Lulus: [x]
10. body POST tetap bisa diubah dan disimpan
  - Langkah: Ubah satu isian body endpoint POST tanpa mengubah URL-nya, tekan Simpan, lalu Muat ulang.
  - Hasil benar: Isian baru tersimpan dan URL endpoint itu tetap seperti semula.
  - Lulus: [x]

## Uji: Tampilan UI baru dan mobile responsif
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error lint.
  - Lulus: [x]
3. Desktop tampil rapi dan perilaku lama utuh
  - Langkah: Buka http://localhost:4000 di lebar layar 1280px ke atas. Pindah antar halaman lewat menu, ganti tema gelap dan terang, ganti nama tab dengan klik dua kali, tambah dan tutup tab, buka Pengaturan.
  - Hasil benar: header satu baris dan menempel di atas saat scroll. Kartu terlihat lebih berlapis dan hover kartu halus. Semua fungsi di atas bekerja seperti sebelumnya.
  - Lulus: [x]
4. Mobile 375px: tidak ada geser samping dan menu bisa digeser
  - Langkah: Buka http://localhost:4000 lewat DevTools mode perangkat lebar 375px. Scroll halaman, lalu geser menu halaman ke kiri dan kanan, lalu pindah ke halaman Postman.
  - Hasil benar: halaman tidak bisa digeser ke samping. Header berupa dua baris (logo dan aksi, lalu menu). Halaman aktif otomatis terlihat di menu. Tombol Pengaturan hanya berupa ikon. Header tidak menempel di layar mobile.
  - Lulus: [x]
5. Mobile: sasaran sentuh dan isian nyaman
  - Langkah: Di lebar 375px, ketuk tombol, isian, tab project, tombol tambah tab, dan tombol tutup tab. Ketuk kotak tempel jawaban.
  - Hasil benar: tombol dan isian setinggi sekitar 44px, tab dan tombolnya mudah diketuk, dan teks isian terbaca tanpa zoom otomatis di iPhone.
  - Lulus: [x]
6. Halaman lain di 375px
  - Langkah: Di lebar 375px, buka satu per satu halaman Postman, Database, Salin berkas, Tugas, Prompt, dan Buat prompt.
  - Hasil benar: tidak ada halaman yang bisa digeser ke samping karena header, kartu, dan tab. Bila ada komponen di dalam halaman yang melebar, catat halaman dan komponennya.
  - Lulus: [x]
7. Gerak aman untuk reduced motion
  - Langkah: Aktifkan pengaturan sistem "kurangi gerakan" (reduce motion), muat ulang halaman, lalu buka Pengaturan dan tekan tombol utama.
  - Hasil benar: laci dan tombol tidak beranimasi panjang, fungsi tetap bekerja.
  - Lulus: [x]

## Uji: Perbaikan lint login
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: Tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: Tidak ada error, error `react-hooks/set-state-in-effect` di AuthGate hilang.
  - Lulus: [x]
3. Insights Next.js tidak muncul lagi
  - Langkah: Jalankan ulang server dev, buka http://localhost:4000, lalu lihat lencana Next.js di pojok layar.
  - Hasil benar: Tidak ada Insights "could not validate that a segment has instant navigation" untuk `/`.
  - Lulus: [x]
4. Login dan refresh tetap jalan
  - Langkah: Buka http://localhost:4000 di tab baru, login dengan username dan password yang benar, lalu tekan refresh.
  - Hasil benar: Setelah login Orkestrator tampil, dan setelah refresh langsung masuk tanpa login lagi.
  - Lulus: [x]
5. Tutup tab minta login lagi
  - Langkah: Tutup tab bot, lalu buka http://localhost:4000 di tab baru.
  - Hasil benar: Kartu Masuk muncul lagi.
  - Lulus: [x]

## Uji: Perbaikan Insights dan proxy login
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: Tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: Tidak ada error lint.
  - Lulus: [x]
3. Insights untuk rute / hilang
  - Langkah: Hentikan server dev, jalankan ulang dengan `npm run dev -- -p 4000` di terminal sendiri, buka http://localhost:4000, login, lalu lihat pojok kiri bawah layar dan terminal.
  - Hasil benar: Tidak ada lencana "1 Insight" dan tidak ada pesan "Could not validate that a segment in your UI has instant navigation" untuk rute `/`.
  - Lulus: [x]
4. Peringatan middleware hilang
  - Langkah: Lihat keluaran terminal server dev saat start.
  - Hasil benar: Tidak ada peringatan bahwa konvensi berkas "middleware" sudah usang.
  - Lulus: [x]
5. Login dan refresh tetap jalan
  - Langkah: Di tab baru login dengan username dan password yang benar, lalu tekan refresh.
  - Hasil benar: Orkestrator tampil normal, dan setelah refresh langsung masuk tanpa login lagi.
  - Lulus: [x]
6. API tanpa login tetap ditolak
  - Langkah: Di tab baru yang belum login, buka http://localhost:4000/api/config langsung di address bar.
  - Hasil benar: Respons JSON dengan success false dan pesan belum login, status 401.
  - Lulus: [x]

## Uji: Perbaikan Insights dan proxy login
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: Tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: Tidak ada error lint.
  - Lulus: [x]
3. Insights untuk rute / hilang
  - Langkah: Hentikan server dev, jalankan ulang dengan `npm run dev -- -p 4000` di terminal sendiri, buka http://localhost:4000, login, lalu lihat pojok kiri bawah layar dan terminal.
  - Hasil benar: Tidak ada lencana "1 Insight" dan tidak ada pesan "Could not validate that a segment in your UI has instant navigation" untuk rute `/`.
  - Lulus: [x]
4. Peringatan middleware hilang
  - Langkah: Lihat keluaran terminal server dev saat start.
  - Hasil benar: Tidak ada peringatan bahwa konvensi berkas "middleware" sudah usang.
  - Lulus: [x]
5. Login dan refresh tetap jalan
  - Langkah: Di tab baru login dengan username dan password yang benar, lalu tekan refresh.
  - Hasil benar: Orkestrator tampil normal, dan setelah refresh langsung masuk tanpa login lagi.
  - Lulus: [x]
6. API tanpa login tetap ditolak
  - Langkah: Di tab baru yang belum login, buka http://localhost:4000/api/config langsung di address bar.
  - Hasil benar: Respons JSON dengan success false dan pesan belum login, status 401.
  - Lulus: [x]

## Uji: Sisa uji login
### BOT
1. Password salah ditolak dan dikunci
  - Langkah: Di tab baru, isi username benar dan password salah, klik Masuk. Ulangi sampai 5 kali.
  - Hasil benar: Muncul pesan "Username atau password salah." dan halaman tetap terkunci. Setelah 5 kali salah muncul pesan terlalu banyak percobaan selama sekitar 30 detik.
  - Lulus: [x]
2. Tombol Keluar
  - Langkah: Setelah login, klik Keluar di header.
  - Hasil benar: Halaman dimuat ulang dan kartu Masuk muncul.
  - Lulus: [x]
3. Semua halaman dan ekspor env jalan setelah login
  - Langkah: Setelah login buka Postman, Database, Salin berkas, Tugas, Prompt, dan Buat prompt, lalu ekspor env di Postman.
  - Hasil benar: Semua halaman memuat data, tidak ada 401 di konsol browser, berkas ekspor terunduh, dan tidak ada lencana Insights baru di halaman mana pun.
  - Lulus: [x]

## Uji: Insights di semua halaman
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: Tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: Tidak ada error lint.
  - Lulus: [x]
3. Tidak ada Insights di enam halaman
  - Langkah: Jalankan ulang server dev, login, lalu buka satu per satu Postman, Database, Salin berkas, Tugas, Prompt, dan Buat prompt. Lihat pojok kiri bawah layar dan terminal di tiap halaman.
  - Hasil benar: Tidak ada lencana "1 Insight" dan tidak ada pesan "Could not validate that a segment in your UI has instant navigation" di halaman mana pun.
  - Lulus: [x]
4. Semua halaman tetap berfungsi
  - Langkah: Di tiap halaman dari uji 3, pindah tab project lalu muat ulang halaman.
  - Hasil benar: Data termuat, pindah tab memuat ulang isi halaman, dan tidak ada 401 di konsol browser.
  - Lulus: [x]
5. Ekspor env Postman setelah login
  - Langkah: Di halaman Postman buka sebuah collection, lalu klik Ekspor env.
  - Hasil benar: Berkas ekspor terunduh tanpa pesan 401.
  - Lulus: [x]
6. Tombol Keluar
  - Langkah: Klik Keluar di header.
  - Hasil benar: Halaman dimuat ulang dan kartu Masuk muncul.
  - Lulus: [x]

## Uji: Insights di semua halaman
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: Tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: Tidak ada error lint.
  - Lulus: [x]
3. Tidak ada Insights di enam halaman
  - Langkah: Jalankan ulang server dev, login, lalu buka satu per satu Postman, Database, Salin berkas, Tugas, Prompt, dan Buat prompt. Lihat pojok kiri bawah layar dan terminal di tiap halaman.
  - Hasil benar: Tidak ada lencana "1 Insight" dan tidak ada pesan "Could not validate that a segment in your UI has instant navigation" di halaman mana pun.
  - Lulus: [x]
4. Semua halaman tetap berfungsi
  - Langkah: Di tiap halaman dari uji 3, pindah tab project lalu muat ulang halaman.
  - Hasil benar: Data termuat, pindah tab memuat ulang isi halaman, dan tidak ada 401 di konsol browser.
  - Lulus: [x]
5. Ekspor env Postman setelah login
  - Langkah: Di halaman Postman buka sebuah collection, lalu klik Ekspor env.
  - Hasil benar: Berkas ekspor terunduh tanpa pesan 401.
  - Lulus: [x]
6. Tombol Keluar
  - Langkah: Klik Keluar di header.
  - Hasil benar: Halaman dimuat ulang dan kartu Masuk muncul.
  - Lulus: [x]

## Uji: Tampilan baru v2 bilah aksi
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error lint.
  - Lulus: [x]
3. Tampilan desktop satu kolom
  - Langkah: buka Orkestrator di browser selebar 1400px dalam tema gelap.
  - Hasil benar: kartu 1 sampai 4 tersusun ke bawah dalam satu kolom di tengah, warna grafit dengan aksen oranye, tombol utama berwarna solid, dan tidak ada ungu atau gradien yang tersisa di logo, nomor langkah, maupun tombol.
  - Lulus: [x]
4. Tampilan HP tanpa geser samping
  - Langkah: buka DevTools, pilih lebar 375px, lalu gulir semua kartu.
  - Hasil benar: tidak ada geser samping, bilah bawah tidak menutupi tombol di dasar kartu 4, dan tombol di kartu 3 melebar mengisi baris.
  - Lulus: [x]
5. Bilah aksi: tempel
  - Langkah: kosongkan kotak teks, salin satu jawaban Claude, lalu ketuk "Tempel jawaban" di bilah bawah.
  - Hasil benar: kotak teks terisi, hitungan file dan uji naik, penanda langkah 1 menjadi centang hijau, dan tombol bawah berganti menjadi "Terapkan N" sesuai jumlah file. Bila clipboard ditolak, layar melompat ke kotak teks dan kotak itu terfokus.
  - Lulus: [x]
6. Bilah aksi: terapkan, cek, catat
  - Langkah: ketuk tombol bawah berturut-turut sampai selesai.
  - Hasil benar: urutannya Terapkan N, Cek kode, lalu Catat hasil. Tombol menampilkan putaran saat berjalan, dan hasilnya sama dengan tombol di kartunya masing-masing.
  - Lulus: [x]
7. Penanda langkah bisa diketuk
  - Langkah: ketuk penanda 1, 2, 3, dan 4 di bilah bawah satu per satu.
  - Hasil benar: layar melompat ke kartu yang sesuai. Di lebar 375px penanda berupa angka saja, dan di desktop angka disertai namanya.
  - Lulus: [x]
8. Tidak ada scroll di dalam scroll di HP
  - Langkah: di lebar 375px, tempel jawaban Claude yang berisi banyak file, lalu terapkan.
  - Hasil benar: daftar file di kartu 2 memanjang mengikuti halaman tanpa kotak gulir sendiri. Di desktop daftar itu dibatasi tingginya dan bisa digulir.
  - Lulus: [x]
9. Tema terang
  - Langkah: ganti ke tema terang lewat tombol tema di header, lalu lihat semua kartu dan bilah bawah.
  - Hasil benar: latar kertas hangat, teks di atas tombol oranye terbaca jelas, dan bilah bawah tetap terlihat.
  - Lulus: [x]

## Uji: Tampilan baru v2 bilah aksi
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error lint.
  - Lulus: [x]
3. Tampilan desktop satu kolom
  - Langkah: buka Orkestrator di browser selebar 1400px dalam tema gelap.
  - Hasil benar: kartu 1 sampai 4 tersusun ke bawah dalam satu kolom di tengah, warna grafit dengan aksen oranye, tombol utama berwarna solid, dan tidak ada ungu atau gradien yang tersisa di logo, nomor langkah, maupun tombol.
  - Lulus: [x]
4. Tampilan HP tanpa geser samping
  - Langkah: buka DevTools, pilih lebar 375px, lalu gulir semua kartu.
  - Hasil benar: tidak ada geser samping, bilah bawah tidak menutupi tombol di dasar kartu 4, dan tombol di kartu 3 melebar mengisi baris.
  - Lulus: [x]
5. Bilah aksi: tempel
  - Langkah: kosongkan kotak teks, salin satu jawaban Claude, lalu ketuk "Tempel jawaban" di bilah bawah.
  - Hasil benar: kotak teks terisi, hitungan file dan uji naik, penanda langkah 1 menjadi centang hijau, dan tombol bawah berganti menjadi "Terapkan N" sesuai jumlah file. Bila clipboard ditolak, layar melompat ke kotak teks dan kotak itu terfokus.
  - Lulus: [x]
6. Bilah aksi: terapkan, cek, catat
  - Langkah: ketuk tombol bawah berturut-turut sampai selesai.
  - Hasil benar: urutannya Terapkan N, Cek kode, lalu Catat hasil. Tombol menampilkan putaran saat berjalan, dan hasilnya sama dengan tombol di kartunya masing-masing.
  - Lulus: [x]
7. Penanda langkah bisa diketuk
  - Langkah: ketuk penanda 1, 2, 3, dan 4 di bilah bawah satu per satu.
  - Hasil benar: layar melompat ke kartu yang sesuai. Di lebar 375px penanda berupa angka saja, dan di desktop angka disertai namanya.
  - Lulus: [x]
8. Tidak ada scroll di dalam scroll di HP
  - Langkah: di lebar 375px, tempel jawaban Claude yang berisi banyak file, lalu terapkan.
  - Hasil benar: daftar file di kartu 2 memanjang mengikuti halaman tanpa kotak gulir sendiri. Di desktop daftar itu dibatasi tingginya dan bisa digulir.
  - Lulus: [x]
9. Tema terang
  - Langkah: ganti ke tema terang lewat tombol tema di header, lalu lihat semua kartu dan bilah bawah.
  - Hasil benar: latar kertas hangat, teks di atas tombol oranye terbaca jelas, dan bilah bawah tetap terlihat.
  - Lulus: [x]

## Uji: Tampilan v3 langkah fokus
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error lint.
  - Lulus: [x]
3. Keadaan awal
  - Langkah: buka Orkestrator dengan kotak teks kosong di lebar 375px, tema gelap.
  - Hasil benar: hanya kartu "Jawaban Claude" yang terbuka. Langkah 2, 3, dan 4 berupa baris ringkas dengan teks seperti "Belum ada file". Latar hitam netral, aksen hijau limau, tombol berbentuk pil, tidak ada oranye atau ungu tersisa.
  - Lulus: [x]
4. Bilah aksi baru
  - Langkah: lihat panel di bawah layar.
  - Hasil benar: ada 4 segmen progres, teks "Langkah 1 dari 4 · Tempel", dan satu tombol selebar panel setinggi 48px. Panel tidak menutupi isi kartu paling bawah.
  - Lulus: [x]
5. Langkah maju otomatis
  - Langkah: ketuk "Tempel jawaban" dengan jawaban Claude di clipboard, lalu ketuk tombol bawah satu per satu sampai "Catat hasil".
  - Hasil benar: setelah tempel, kartu 1 mengecil dengan ringkasan "N file, M uji dikenali" dan kartu 2 terbuka. Setelah Terapkan, kartu 2 mengecil dan kartu 3 terbuka. Segmen yang selesai berwarna hijau, dan teks "Langkah x dari 4" ikut berganti.
  - Lulus: [x]
6. Buka dan tutup manual
  - Langkah: ketuk baris ringkas langkah 1, lalu ketuk "Ciutkan langkah 1".
  - Hasil benar: kartu 1 terbuka dengan isi dan teksnya masih utuh. Tombol Ciutkan menutupnya lagi menjadi baris ringkas. Ketuk segmen progres nomor 2 membuka kartu 2 dan melompat ke sana.
  - Lulus: [x]
7. Langkah yang gagal tetap terlihat
  - Langkah: terapkan jawaban yang punya file dengan path salah (supaya ada yang gagal), lalu jalankan Cek kode.
  - Hasil benar: kartu 2 tetap terbuka dan menampilkan pesan galat. Kartu 3 tetap terbuka saat sudah di langkah 4, dengan keluaran cek kode masih terbaca.
  - Lulus: [x]
8. Tanpa geser samping di HP
  - Langkah: di lebar 375px, gulir semua langkah dalam keadaan terbuka.
  - Hasil benar: tidak ada geser samping, dan tombol di dasar kartu 4 tidak tertutup panel bawah.
  - Lulus: [x]
9. Tema terang
  - Langkah: ganti ke tema terang lewat tombol tema di header.
  - Hasil benar: latar putih tulang, aksen hijau zaitun tua, teks putih di atas tombol utama terbaca jelas, dan panel bawah tetap terlihat.
  - Lulus: [x]
10. Kosongkan
  - Langkah: ketuk "Kosongkan" di kartu 1 setelah semua langkah berjalan.
  - Hasil benar: kembali ke keadaan awal, hanya kartu 1 yang terbuka, dan ringkasan kembali ke "Belum ...".
  - Lulus: [x]

## Uji: Gaya total Indigo Tinta
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. Orkestrator di desktop
  - Langkah: buka http://localhost:4000 di jendela selebar 1280px, tempel satu jawaban AI yang berisi file dan uji, lalu perhatikan kolom kiri.
  - Hasil benar: rel progres empat langkah menempel di kiri saat halaman digulir, tombol aksi berikutnya ada di rel itu, langkah terbuka di kanan, tidak ada panel bawah, dan mengetuk nama langkah menggulir ke kartunya.
  - Lulus: [x]
4. Orkestrator di HP
  - Langkah: buka halaman yang sama di lebar 375px (mode perangkat di browser atau HP asli) dan jalankan alur tempel, terapkan, cek kode.
  - Hasil benar: satu kolom, panel bawah dengan empat segmen dan satu tombol aksi, tidak ada geser samping, isi terakhir tidak tertutup panel bawah, menu halaman bisa digeser dan halaman aktif ada di tengah.
  - Lulus: [x]
5. Tema terang dan gelap
  - Langkah: tekan tombol tema di header pada Orkestrator, Postman, dan Pengaturan.
  - Hasil benar: kedua tema terbaca jelas, tombol utama berteks kontras (gelap di atas indigo muda, putih di atas indigo tua), dan tidak ada sisa warna hijau limau atau gradien hijau ke biru di tiga halaman itu.
  - Lulus: [x]
6. Halaman Postman di HP
  - Langkah: buka /postman di lebar 375px, buka satu collection, ketuk satu endpoint yang punya body form, lalu ubah satu field.
  - Hasil benar: setelah endpoint diketuk halaman turun ke detailnya, tiap field tampil sebagai kartu dua baris tanpa terpotong, variabel endpoint satu kolom, daftar endpoint tidak punya scroll di dalam scroll, dan tidak ada geser samping.
  - Lulus: [x]
7. Halaman Postman di desktop
  - Langkah: buka /postman di lebar 1280px, pilih endpoint, ubah URL, klik Simpan, lalu klik Jalankan.
  - Hasil benar: dua kolom (daftar kiri, detail kanan), Simpan dan Jalankan tetap berfungsi seperti sebelumnya, dan tidak ada tombol Jalankan yang terpotong.
  - Lulus: [x]
8. Pengaturan dan Setup
  - Langkah: buka Pengaturan di lebar 375px lalu 1280px, buka satu repo, ubah nama project, simpan; lalu buka Setup ulang dan lewati semua langkahnya.
  - Hasil benar: laci Pengaturan memenuhi layar di HP dan berupa panel kanan di desktop, tombol Simpan dan Batal selalu terlihat, bilah progres Setup bergerak, tombol Lanjut penuh lebar di HP, dan data yang disimpan sama seperti sebelumnya.
  - Lulus: [x]
9. Tab project
  - Langkah: tambah satu tab project, ganti nama dengan klik dua kali, pindah antar tab, lalu tutup tab itu.
  - Hasil benar: semua aksi tab tetap bekerja, tombol tutup dan tambah mudah diketuk di HP.
  - Lulus: [x]
10. Halaman lain tidak rusak
  - Langkah: buka /database, /salin, /tasks, /prompt, dan /buat-prompt di lebar 375px dan 1280px.
  - Hasil benar: semua halaman terbuka dengan palet baru, tanpa geser samping, dan tanpa elemen yang tidak terbaca. Belum bisa diuji: komponen di halaman-halaman ini belum dikirim, jadi hasilnya baru diketahui setelah dilihat langsung.
  - Lulus: [x]

### Belum bisa diuji
komponen di halaman-halaman ini belum dikirim, jadi hasilnya baru diketahui setelah dilihat langsung.

## Uji: Gaya total Indigo Tinta
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. Orkestrator di desktop
  - Langkah: buka http://localhost:4000 di jendela selebar 1280px, tempel satu jawaban AI yang berisi file dan uji, lalu perhatikan kolom kiri.
  - Hasil benar: rel progres empat langkah menempel di kiri saat halaman digulir, tombol aksi berikutnya ada di rel itu, langkah terbuka di kanan, tidak ada panel bawah, dan mengetuk nama langkah menggulir ke kartunya.
  - Lulus: [x]
4. Orkestrator di HP
  - Langkah: buka halaman yang sama di lebar 375px (mode perangkat di browser atau HP asli) dan jalankan alur tempel, terapkan, cek kode.
  - Hasil benar: satu kolom, panel bawah dengan empat segmen dan satu tombol aksi, tidak ada geser samping, isi terakhir tidak tertutup panel bawah, menu halaman bisa digeser dan halaman aktif ada di tengah.
  - Lulus: [x]
5. Tema terang dan gelap
  - Langkah: tekan tombol tema di header pada Orkestrator, Postman, dan Pengaturan.
  - Hasil benar: kedua tema terbaca jelas, tombol utama berteks kontras (gelap di atas indigo muda, putih di atas indigo tua), dan tidak ada sisa warna hijau limau atau gradien hijau ke biru di tiga halaman itu.
  - Lulus: [x]
6. Halaman Postman di HP
  - Langkah: buka /postman di lebar 375px, buka satu collection, ketuk satu endpoint yang punya body form, lalu ubah satu field.
  - Hasil benar: setelah endpoint diketuk halaman turun ke detailnya, tiap field tampil sebagai kartu dua baris tanpa terpotong, variabel endpoint satu kolom, daftar endpoint tidak punya scroll di dalam scroll, dan tidak ada geser samping.
  - Lulus: [x]
7. Halaman Postman di desktop
  - Langkah: buka /postman di lebar 1280px, pilih endpoint, ubah URL, klik Simpan, lalu klik Jalankan.
  - Hasil benar: dua kolom (daftar kiri, detail kanan), Simpan dan Jalankan tetap berfungsi seperti sebelumnya, dan tidak ada tombol Jalankan yang terpotong.
  - Lulus: [x]
8. Pengaturan dan Setup
  - Langkah: buka Pengaturan di lebar 375px lalu 1280px, buka satu repo, ubah nama project, simpan; lalu buka Setup ulang dan lewati semua langkahnya.
  - Hasil benar: laci Pengaturan memenuhi layar di HP dan berupa panel kanan di desktop, tombol Simpan dan Batal selalu terlihat, bilah progres Setup bergerak, tombol Lanjut penuh lebar di HP, dan data yang disimpan sama seperti sebelumnya.
  - Lulus: [x]
9. Tab project
  - Langkah: tambah satu tab project, ganti nama dengan klik dua kali, pindah antar tab, lalu tutup tab itu.
  - Hasil benar: semua aksi tab tetap bekerja, tombol tutup dan tambah mudah diketuk di HP.
  - Lulus: [x]
10. Halaman lain tidak rusak
  - Langkah: buka /database, /salin, /tasks, /prompt, dan /buat-prompt di lebar 375px dan 1280px.
  - Hasil benar: semua halaman terbuka dengan palet baru, tanpa geser samping, dan tanpa elemen yang tidak terbaca. Belum bisa diuji: komponen di halaman-halaman ini belum dikirim, jadi hasilnya baru diketahui setelah dilihat langsung.
  - Lulus: [x]

### Belum bisa diuji
komponen di halaman-halaman ini belum dikirim, jadi hasilnya baru diketahui setelah dilihat langsung.

## Uji: Orkestrator tiga langkah dan toast
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error lint.
  - Lulus: [x]
3. Tahap Jalankan pengujian sudah hilang
  - Langkah: Buka http://localhost:4000, lihat daftar langkah di halaman, di rel kiri (desktop), dan di panel bawah (lebar 375px).
  - Hasil benar: hanya ada tiga langkah (Jawaban Claude, Terapkan file ke repo, Catat hasil uji). Panel bawah punya tiga segmen dan tertulis "Langkah 1 dari 3".
  - Lulus: [x]
4. Alur tempel, terapkan, catat tetap jalan
  - Langkah: Tempel jawaban Claude yang berisi file dan uji, lalu klik Terapkan.
  - Hasil benar: setelah file berhasil diterapkan, langkah 3 terbuka otomatis dan tombol bawah berubah menjadi "Catat hasil".
  - Lulus: [x]
5. Keluaran Play tampil di langkah 3
  - Langkah: Di langkah 3, klik Play pada uji yang Langkah-nya perintah, misalnya `npm run typecheck`.
  - Hasil benar: panel keluaran muncul di bawah daftar uji, menampilkan log dan hasil Lulus atau Gagal pada uji tersebut.
  - Lulus: [x]
6. Toast saat Salin hasil uji
  - Langkah: Tandai satu uji Lulus atau Gagal, lalu klik Salin hasil uji.
  - Hasil benar: toast hijau "Hasil uji tersalin ke clipboard." muncul di atas layar dan hilang sendiri sekitar 3 detik. Isi clipboard adalah laporan hasil uji.
  - Lulus: [x]
7. Toast saat Catat hasil
  - Langkah: Klik Catat hasil (di kartu langkah 3 dan di panel bawah).
  - Hasil benar: toast muncul dengan pesan dari server (hijau bila berhasil, merah bila gagal), dan pesan yang sama tetap tampil di panel keluaran.
  - Lulus: [x]
8. Layar sempit dan tema terang
  - Langkah: Buka di lebar 375px, ganti ke tema terang, lalu picu satu toast.
  - Hasil benar: toast terbaca, tidak melebihi lebar layar, tidak tertutup header, dan halaman tidak bergeser ke samping.
  - Lulus: [x]

### Belum bisa diuji
toast merah "Gagal menyalin" butuh izin clipboard ditolak di browser.

## Uji: Halaman Terminal
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: Selesai tanpa error (kode keluar 0).
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: Selesai tanpa error (kode keluar 0).
  - Lulus: [x]
3. Halaman terbuka dan perintah baca berjalan
  - Langkah: Login, buka halaman Terminal dari menu, pilih satu repo, ketik git status, lalu klik Jalankan.
  - Hasil benar: Menu Terminal tampil sebagai tab aktif dan bilah tab project muncul. Satu entri berstatus Selesai tampil dengan kode keluar 0, durasi, dan log yang memuat keluaran git.
  - Lulus: [x]
4. Perintah yang berjalan terus atau berisiko ditolak
  - Langkah: Ketik satu per satu npm run dev, npm run build, php artisan serve, php artisan migrate:fresh, dan git status && dir. Perhatikan pesan di bawah isian dan tombol Jalankan.
  - Hasil benar: Tiap perintah menampilkan alasan penolakan berwarna merah dan tombol Jalankan nonaktif.
  - Lulus: [x]
5. Berkas rahasia dan path luar repo ditolak
  - Langkah: Ketik git show HEAD:.env, lalu node ../x.js, lalu git diff ../
  - Hasil benar: Ketiganya ditolak dengan pesan berkas rahasia, node hanya untuk versi, atau path di luar folder repo.
  - Lulus: [x]
6. Dialog konfirmasi bisa dibatalkan
  - Langkah: Ketik npm audit fix --dry-run lalu klik Jalankan. Di dialog klik Batal. Ulangi, lalu tutup dialog dengan tombol Esc.
  - Hasil benar: Dialog muncul dengan perintah, nama repo, dan alasan. Setelah Batal atau Esc dialog tertutup dan tidak ada entri baru di riwayat.
  - Lulus: [x]
7. Dialog konfirmasi bisa disetujui
  - Langkah: Ketik npm audit fix --dry-run, klik Jalankan, lalu klik Ya, jalankan.
  - Hasil benar: Satu entri baru muncul. Statusnya Selesai, atau Gagal bila tidak ada internet. package.json dan package-lock.json tidak berubah.
  - Lulus: [x]
8. Perintah gagal tampil lengkap dengan log
  - Langkah: Ketik npm run skrip-yang-tidak-ada lalu klik Jalankan.
  - Hasil benar: Entri berstatus Gagal dengan kode keluar bukan 0 dan log berisi pesan error npm.
  - Lulus: [x]
9. Riwayat, salin log, dan bersihkan
  - Langkah: Jalankan dua perintah, buka dan tutup entri lama lewat ketukan, klik Salin log lalu tempel di editor, lalu klik Bersihkan riwayat.
  - Hasil benar: Entri terbaru terbuka otomatis dan yang lama tertutup. Toast Log disalin muncul, hasil tempel sama dengan log, dan riwayat kosong setelah dibersihkan.
  - Lulus: [x]
10. API tanpa login ditolak
  - Langkah: Kirim POST ke alamat /api/terminal tanpa header x-bot-token (misalnya lewat Postman).
  - Hasil benar: Respons 401 dan tidak ada perintah yang dijalankan.
  - Lulus: [x]
11. Pindah tab project
  - Langkah: Jalankan satu perintah, lalu pindah ke tab project lain (atau kembali) lewat bilah tab.
  - Hasil benar: Riwayat kosong dan daftar repo mengikuti project di tab yang dipilih.
  - Lulus: [x]
12. Tampilan HP
  - Langkah: Buka halaman Terminal di lebar 375px, jalankan perintah berlog panjang, dan buka dialog konfirmasi.
  - Hasil benar: Tidak ada geser samping, log membungkus baris, tombol dan isian mudah diketuk, dan dialog muncul rapat di bawah layar.
  - Lulus: [x]

## Uji: Editor berkas dan login editor
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
3. Menu Editor dan form login editor
  - Langkah: setelah login bot, klik menu Editor di header.
  - Hasil benar: menu Editor aktif, halaman menampilkan kartu "Buka kunci editor" (bukan daftar berkas), bilah tab project tampil.
  - Lulus: [x]
4. Password editor salah tidak mengeluarkan login bot
  - Langkah: isi username editor benar dan password salah, klik Buka editor, lalu pindah ke halaman Terminal.
  - Hasil benar: muncul "Username atau password editor salah.", isian password dikosongkan, dan halaman Terminal tetap bisa dipakai tanpa diminta login bot lagi.
  - Lulus: [x]
5. Lima kali salah mengunci login editor
  - Langkah: isi password editor salah lima kali berturut-turut, lalu coba sekali lagi dengan password benar sebelum 30 detik berlalu, lalu coba lagi setelah 30 detik.
  - Hasil benar: percobaan sebelum 30 detik ditolak dengan "Terlalu banyak percobaan. Coba lagi sebentar.", dan setelah 30 detik login berhasil.
  - Lulus: [x]
6. Login editor berhasil dan tree tampil
  - Langkah: login dengan akun editor yang benar, lalu pilih repo frontend atau backend project.
  - Hasil benar: daftar berkas tampil (folder di atas, berkas di bawah), `.env` tampil dengan ikon kunci, `node_modules` dan `.git` tidak tampil, dan pencarian menyaring berkas sesuai path.
  - Lulus: [x]
7. Berkas bot tetap dikunci
  - Langkah: pilih repo BOT di halaman Editor, lalu cari `.env.local`, `bot-config.json`, `bot-projects.json`, dan `bot-databases` di kotak pencarian.
  - Hasil benar: keempatnya tidak muncul di daftar.
  - Lulus: [x]
8. Shortcut di editor
  - Langkah: buka satu berkas, klik di area kode, tekan Ctrl+A, lalu Ctrl+C, lalu pindah ke akhir berkas dan tekan Ctrl+V, lalu tekan Tab, lalu Esc.
  - Hasil benar: Ctrl+A memblok seluruh isi, Ctrl+V menempel isi yang disalin, Tab menyisipkan 4 spasi tanpa pindah fokus, Esc keluar dari area kode, nomor baris tetap sejajar saat digulir, dan label "belum disimpan" muncul.
  - Lulus: [x]
9. Simpan dengan Ctrl+S
  - Langkah: ubah satu baris di berkas uji, tekan Ctrl+S, lalu periksa perubahan di VS Code atau lewat `git diff` di halaman Terminal.
  - Hasil benar: toast "... disimpan." muncul, label "belum disimpan" hilang, perubahan ada di disk, dan berkas yang memakai CRLF tetap CRLF (git diff hanya menunjukkan baris yang diubah).
  - Lulus: [x]
10. Konflik saat berkas berubah di luar editor
  - Langkah: buka berkas di Editor, ubah dan simpan berkas yang sama di VS Code, lalu ubah di Editor dan klik Simpan; pilih Batal, lalu ulangi dan pilih OK.
  - Hasil benar: muncul pertanyaan "Berkas berubah di disk sejak dibuka. Timpa dengan isi di editor?"; Batal menampilkan toast merah tanpa menulis berkas, OK menimpa berkas dengan isi Editor.
  - Lulus: [x]
11. Perubahan belum disimpan dijaga
  - Langkah: ubah berkas tanpa menyimpan, lalu klik berkas lain di daftar, lalu klik repo lain, lalu klik Kunci editor.
  - Hasil benar: ketiganya meminta konfirmasi dulu; Batal tetap di berkas yang sama dengan perubahan utuh.
  - Lulus: [x]
12. Refresh dan Kunci editor
  - Langkah: setelah login editor, refresh halaman, lalu klik Kunci editor, lalu buka halaman Terminal.
  - Hasil benar: setelah refresh editor tetap terbuka tanpa login ulang; setelah Kunci editor kartu login editor muncul lagi; login bot tetap aktif di halaman Terminal.
  - Lulus: [x]
13. Akun editor sama dengan akun bot ditolak
  - Langkah: isi `EDITOR_PASSWORD` di `.env.local` dengan nilai yang sama dengan `BOT_PASSWORD`, jalankan ulang server, lalu coba login editor; kembalikan nilai yang berbeda setelahnya.
  - Hasil benar: muncul pesan "Akun editor harus berbeda dari login bot..." dan editor tidak terbuka.
  - Lulus: [x]
14. Tampilan HP 375px
  - Langkah: buka halaman Editor di lebar 375px (DevTools mode perangkat), buka satu berkas lewat Daftar berkas.
  - Hasil benar: tidak ada geser samping pada halaman, daftar berkas tertutup otomatis setelah berkas dibuka dan bisa dibuka lagi lewat tombol Daftar berkas, isi kode bisa digeser ke samping di dalam area editor saja.
  - Lulus: [x]

## Uji: Tombol Blok semua, Salin, Tempel di Editor
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
3. Tombol Blok semua
  - Langkah: buka satu berkas di Editor, klik tombol Blok semua.
  - Hasil benar: seluruh isi berkas terblok, dan kursor tetap di area kode.
  - Lulus: [x]
4. Tombol Salin dengan dan tanpa blok
  - Langkah: blok beberapa baris lalu klik Salin dan tempel di aplikasi lain; lalu klik di satu titik tanpa blok, klik Salin, dan tempel lagi di aplikasi lain.
  - Hasil benar: yang pertama hanya baris yang diblok dengan toast "Teks yang diblok disalin.", yang kedua seluruh isi berkas dengan toast "Semua isi disalin."
  - Lulus: [x]
5. Tombol Tempel dan Undo
  - Langkah: salin teks dari aplikasi lain, letakkan kursor di Editor, klik Tempel (izinkan bila browser bertanya), lalu tekan Ctrl+Z.
  - Hasil benar: teks tersisip di posisi kursor dengan toast "Teks ditempel.", label "belum disimpan" muncul, dan Ctrl+Z membatalkan tempelan.
  - Lulus: [x]
6. Tempel menggantikan teks yang diblok
  - Langkah: blok satu kata, lalu klik Tempel.
  - Hasil benar: kata yang diblok diganti isi clipboard.
  - Lulus: [x]
7. Tombol di HP
  - Langkah: buka halaman Editor di HP, buka satu berkas, ketuk di area kode, lalu ketuk Blok semua, Salin, dan Tempel bergantian.
  - Hasil benar: ketiganya bekerja dengan toast yang sesuai, keyboard HP tidak tertutup saat tombol diketuk, dan tidak ada geser samping pada halaman.
  - Lulus: [x]
8. Pesan bila clipboard ditolak
  - Langkah: buka Editor lewat alamat tanpa HTTPS (misalnya `http://` IP VPS), klik Salin, lalu klik Tempel.
  - Hasil benar: Salin tetap berhasil lewat cara lama, sedangkan Tempel menampilkan toast merah "Browser menolak membaca clipboard. Tekan lama di area kode lalu pilih Tempel."
  - Lulus: [x]
9. Shortcut keyboard tetap jalan
  - Langkah: di area kode tekan Ctrl+A, Ctrl+C, Ctrl+V, Tab, lalu Ctrl+S.
  - Hasil benar: semua bekerja seperti sebelumnya dan berkas tersimpan dengan toast.
  - Lulus: [x]

## Uji: Uji di browser lewat URL
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error, termasuk di `UjiRunner.tsx`.
  - Lulus: [x]
3. Uji lulus dari Orkestrator
  - Langkah: Browser: jalankan uji-bot/ujiurl-1.json
  - Hasil benar: setelah file diterapkan dan jawaban ini ditempel, klik Buka di browser. Tab baru terbuka ke halaman Tugas dengan panel di pojok kanan bawah. Enam langkah berlabel LULUS, panel berstatus LULUS, dan Orkestrator menandai nomor ini Lulus otomatis dengan log yang sama di keluaran.
  - Lulus: [x]
4. Uji gagal terdeteksi
  - Langkah: Browser: jalankan uji-bot/ujiurl-2.json
  - Hasil benar: tab baru menunjukkan langkah 3 GAGAL setelah sekitar 10 detik dan langkah 4 dilewati. Orkestrator menandai nomor ini Gagal, dan itu hasil yang benar. Setelah memastikan, tandai Lulus sendiri untuk uji ini.
  - Lulus: [x]
5. Pindah halaman dan lanjut setelah muat ulang
  - Langkah: Browser: jalankan uji-bot/ujiurl-3.json
  - Hasil benar: tab pindah dari halaman Tugas ke Buat prompt, dan langkah sesudah pindah (cek alamat dan tanpa error console) tetap jalan sampai LULUS. Orkestrator menandai nomor ini Lulus.
  - Lulus: [x]
6. Alamat langsung tanpa Orkestrator
  - Langkah: Di tab biasa yang sudah login, buka alamat bot diikuti /tasks#uji=ujiurl.1 (tanpa bagian repo).
  - Hasil benar: panel uji muncul dan menjalankan enam langkah yang sama sampai LULUS, lalu alamat tidak lagi memuat bagian #uji.
  - Lulus: [x]
7. Berkas bot tidak ada
  - Langkah: Di tab biasa yang sudah login, buka alamat bot diikuti /tasks#uji=ujiurl.9
  - Hasil benar: panel langsung berstatus GAGAL dengan pesan bahwa uji-bot/ujiurl-9.json tidak ditemukan, dan tidak ada langkah yang dijalankan.
  - Lulus: [x]

### Belum bisa diuji
pelari tidak aktif di build production, jadi perlu `next build` dan `next start` untuk membuktikannya.

## Uji: Prompt per repo
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error lint.
  - Lulus: [x]
3. Migrasi sekali jalan ke repo
  - Langkah: Pastikan berkas prompts/BOT.md masih ada di folder bot. Jalankan bot lalu buka halaman Prompt di tab project BOT.
  - Hasil benar: Prompt BOT tampil dengan isi dan versi yang sama seperti sebelumnya. Di akar repo BOT muncul berkas prompt (nama sesuai Pengaturan, bawaan PROMPT-REPO.md) berisi teks yang sama. prompts/BOT.md pindah ke prompt-backups, dan bila repo sudah punya berkas prompt lama, salinannya ada di prompt-backups.
  - Lulus: [x]
4. Impor masuk ke repo yang dituju
  - Langkah: Di kartu impor, tempel prompt dengan baris pertama target: sesuai id repo kedua (mis. repo BE) lalu impor. Lihat folder kedua repo.
  - Hasil benar: Berkas prompt di folder repo itu berisi prompt yang diimpor. Berkas prompt repo lain tidak berubah (cek jam ubah). Cadangan berkas lama ada di prompt-backups bila sebelumnya sudah ada.
  - Lulus: [x]
5. Update hanya menulis repo targetnya
  - Langkah: Tempel satu blok prompt-update dengan target BOT di kartu Update, tekan Periksa lalu Terapkan. Bandingkan jam ubah berkas prompt di semua repo.
  - Hasil benar: Hanya berkas prompt repo BOT yang berubah. Berkas prompt repo lain tidak tersentuh.
  - Lulus: [x]
6. Sinkron menulis ke repo yang sama
  - Langkah: Tekan Sinkron di prompt BOT, centang satu bagian yang beda, lalu terapkan.
  - Hasil benar: Bagian itu berubah di berkas prompt repo BOT, tanggal Diperbarui hari ini, dan cadangan tercatat.
  - Lulus: [x]
7. Prompt project lain terbaca dari repo-nya
  - Langkah: Centang "Tampilkan prompt semua project" di halaman Prompt.
  - Hasil benar: Prompt repo dari tab project lain ikut tampil, dibaca dari folder repo masing-masing.
  - Lulus: [x]
8. Hapus tidak hidup kembali
  - Langkah: Hapus satu prompt yang berrepo (pakai target uji, bukan BOT), muat ulang halaman Prompt dengan centang semua project.
  - Hasil benar: Berkas prompt di folder repo itu hilang, cadangannya ada di prompt-backups, dan prompt itu tidak muncul lagi setelah muat ulang.
  - Lulus: [x]
9. Target tanpa repo tetap di prompts
  - Langkah: Impor prompt dengan baris pertama target: CANVAS.
  - Hasil benar: Tersimpan di prompts/CANVAS.md milik bot dan tampil di daftar, seperti sebelumnya.
  - Lulus: [x]

## Uji: perbaikan lint ujiRun
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
2. Lint bersih tanpa peringatan
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada peringatan `no-location-assign-relative-destination`, dan tidak ada error maupun peringatan lain yang baru
  - Lulus: [x]
3. Uji browser yang pindah halaman tetap jalan
  - Langkah: Jalankan `npm run dev`, buka Orkestrator, lalu klik "Buka di browser" pada uji yang punya langkah `buka` ke halaman lain (mis. `ujiurl-2`).
  - Hasil benar: tab baru pindah halaman lalu melanjutkan langkah berikutnya, panel di pojok layar menampilkan LULUS, dan Orkestrator menandai nomor ujinya otomatis
  - Lulus: [x]

## Uji: perbaikan lint ujiRun
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error
  - Lulus: [x]
2. Lint bersih tanpa peringatan
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada peringatan `no-location-assign-relative-destination`, dan tidak ada error maupun peringatan lain yang baru
  - Lulus: [x]
3. Uji browser yang pindah halaman tetap jalan
  - Langkah: Jalankan `npm run dev`, buka Orkestrator, lalu klik "Buka di browser" pada uji yang punya langkah `buka` ke halaman lain (mis. `ujiurl-2`).
  - Hasil benar: tab baru pindah halaman lalu melanjutkan langkah berikutnya, panel di pojok layar menampilkan LULUS, dan Orkestrator menandai nomor ujinya otomatis
  - Lulus: [x]

## Uji: terminal-add
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: tanpa error TypeScript.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Tombol git add . berhasil
  - Langkah: Browser: jalankan uji-bot/terminal-add-1.json
  - Hasil benar: riwayat menampilkan `git add .` berstatus Selesai dengan "kode keluar 0". Log tidak memuat "paths are ignored" maupun peringatan CRLF. Perubahan di repo ter-stage. Pembersihan manual bila perlu: jalankan `git reset` di repo itu.
  - Lulus: [x]
4. Commit tidak lagi gagal karena bot-databases
  - Langkah: Buka halaman Terminal, ubah satu berkas di repo (misalnya tambah satu baris komentar), isi pesan commit "uji: commit terminal", klik Commit.
  - Hasil benar: riwayat berstatus Selesai dengan kode keluar 0, toast "Commit berhasil." muncul, dan log tidak memuat "paths are ignored" maupun peringatan CRLF. Commit ini dibuat sungguhan. Bila perlu dibatalkan, jalankan `git reset --soft HEAD~1` sendiri.
  - Lulus: [x]
5. Berkas rahasia tetap tidak ikut ter-stage
  - Langkah: Setelah uji 3 atau 4, jalankan `git status` lewat isian Terminal, lalu periksa log.
  - Hasil benar: tidak ada `bot-databases/`, `bot-config.json`, `bot-projects.json`, maupun berkas `.env` di daftar yang ter-stage.
  - Lulus: [x]

## Uji: terminal-pm2
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: selesai tanpa error.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: selesai tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Nama proses tidak valid ditolak di halaman
  - Langkah: Browser: jalankan uji-bot/terminal-pm2-3.json
  - Hasil benar: `all` dan `-x` memunculkan pesan merah, tombol Restart PM2 nonaktif. Nama `usahaku-v2-staging` menampilkan pratinjau perintahnya, dan isian dikembalikan ke nama itu.
  - Lulus: [x]
4. Dialog konfirmasi dan Batal
  - Langkah: Browser: jalankan uji-bot/terminal-pm2-4.json
  - Hasil benar: dialog "Jalankan perintah ini?" tampil berisi `pm2 restart usahaku-v2-staging` dan peringatan restart. Setelah Batal, dialog tertutup dan tidak ada entri baru di riwayat.
  - Lulus: [x]
5. Isian bebas tetap menolak pm2
  - Langkah: Browser: jalankan uji-bot/terminal-pm2-5.json
  - Hasil benar: pesan penolakan merah tampil dan tombol Jalankan nonaktif.
  - Lulus: [x]
6. Restart sungguhan di VPS
  - Langkah: Di halaman Terminal VPS, pilih repo, pastikan nama `usahaku-v2-staging`, klik Restart PM2, lalu klik "Ya, jalankan". Setelah itu jalankan `pm2 list` di server sendiri.
  - Hasil benar: riwayat berstatus Selesai dengan log dari PM2, toast "PM2 restart selesai." tampil, dan kolom restart (↺) proses itu di `pm2 list` bertambah satu.
  - Lulus: [x]
7. Nama diingat setelah refresh
  - Langkah: Ganti nama proses menjadi nama lain, refresh halaman Terminal, lihat isian, lalu kembalikan ke `usahaku-v2-staging`.
  - Hasil benar: setelah refresh, isian berisi nama yang terakhir diketik.
  - Lulus: [x]

## Uji: terminal-cabang
### BOT
1. Typecheck lolos
  - Langkah: `npm run typecheck`
  - Hasil benar: tanpa error TypeScript.
  - Lulus: [x]
2. Lint lolos
  - Langkah: `npm run lint`
  - Hasil benar: tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Isian cabang tetap setelah muat ulang
  - Langkah: Browser: jalankan uji-bot/terminal-cabang-3.json
  - Hasil benar: setelah halaman dimuat ulang, isian tetap `dev` (push) dan `staging` (pull), dan pratinjau perintah ikut. Di akhir uji isian dikembalikan ke `main`, jadi tidak ada yang perlu dibersihkan.
  - Lulus: [x]
4. Nama cabang tidak valid ditolak
  - Langkah: Browser: jalankan uji-bot/terminal-cabang-4.json
  - Hasil benar: pesan merah muncul untuk `-x bad` dan `a..b`, lalu isian dikembalikan ke `main` dan pratinjau pull kembali normal.
  - Lulus: [x]
5. Dialog konfirmasi menyebut cabang, lalu pindah halaman dan kembali
  - Langkah: Di halaman Terminal isi Cabang push dengan `dev`, klik Push dan baca dialognya, lalu klik Batal. Buka halaman Editor, kembali ke Terminal, dan periksa isian Cabang push. Terakhir isi lagi dengan `main`.
  - Hasil benar: dialog menampilkan `git push origin dev` dan teks "cabang dev"; setelah Batal tidak ada entri baru di riwayat; isian tetap `dev` sesudah pindah halaman. Pull di VPS dengan cabang yang ada (mis. `main`) menyelesaikan dengan kode keluar 0 atau pesan "Already up to date".
  - Lulus: [x]

## Uji: Tombol cache Laravel dan card Git
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error dan tidak ada peringatan baru.
  - Lulus: [x]
3. Card Git dan build tertutup di awal dan tombol cache ada
  - Langkah: Browser: jalankan uji-bot/terminal-artisan-1.json
  - Hasil benar: teks "Git dan build" dan "Bangun ulang cache" tampil, "Pesan commit" terlihat setelah klik Buka, tanpa error console.
  - Lulus: [x]
4. Urutan card dan keadaan awal
  - Langkah: Buka halaman Terminal. Pastikan card "Git dan build" berada di atas card "Terminal", dan isinya tersembunyi dengan tombol "Buka" di pojok kanan card. Ketuk "Buka" lalu "Tutup", lalu refresh halaman.
  - Hasil benar: card Git dan build tertutup setiap halaman dibuka, bisa dibuka dan ditutup lagi, dan isian Cabang push, Cabang pull, serta nama PM2 yang sudah diingat tetap terisi setelah dibuka.
  - Lulus: [x]
5. Tombol cache menampilkan konfirmasi
  - Langkah: Di halaman Terminal, pilih repo Laravel (BE) lalu ketuk "Bangun ulang cache".
  - Hasil benar: muncul dialog konfirmasi yang menyebut keempat perintah. Ketuk Batal, tidak ada entri baru di riwayat.
  - Lulus: [x]
6. Tombol cache menjalankan keempat perintah dengan satu log
  - Langkah: Di halaman Terminal, pilih repo Laravel (BE), ketuk "Bangun ulang cache", lalu "Ya, jalankan".
  - Hasil benar: satu entri riwayat berstatus Selesai, log memuat empat bagian berurutan ($ php artisan optimize:clear, config:cache, route:cache, view:cache) dengan keluaran masing-masing, ada toast "Cache Laravel selesai dibangun ulang.", dan Salin log menyalin semuanya.
  - Lulus: [x]
7. Berhenti di perintah yang gagal
  - Langkah: Jalankan tombol cache di repo yang bukan Laravel (mis. repo Node), lalu konfirmasi.
  - Hasil benar: entri riwayat berstatus Gagal, log hanya memuat perintah pertama dengan pesan error dan baris "Berhenti: ... gagal, perintah berikutnya tidak dijalankan.", tanpa toast sukses.
  - Lulus: [x]

## Uji: Perintah build dengan variabel dan pnpm
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: tanpa error TypeScript.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Variabel dan pnpm diterima, tersimpan saat refresh
  - Langkah: Browser: jalankan uji-bot/terminal-env-3.json
  - Hasil benar: pratinjau menampilkan perintah lengkap dengan variabelnya, dan tetap sama setelah halaman dimuat ulang. Isian dikembalikan ke `npm run build` di akhir uji, jadi tidak ada yang perlu dibersihkan.
  - Lulus: [x]
4. Variabel dan perintah yang tidak diizinkan ditolak di halaman
  - Langkah: Browser: jalankan uji-bot/terminal-env-4.json
  - Hasil benar: `PATH`, `NODE_ENV=staging`, `pnpm install`, dan variabel tanpa perintah masing-masing menampilkan pesan penolakan, lalu pratinjau normal lagi setelah isian dikembalikan.
  - Lulus: [x]
5. Build memakai variabel dan tampil lengkap di riwayat
  - Langkah: Buka halaman Terminal, buka kartu "Git dan build", isi Perintah build dengan "NEXT_PUBLIC_UJI_ENABLED=true npm run typecheck", klik Build proyek, lalu konfirmasi di dialog. Setelah selesai, kembalikan isian ke "npm run build".
  - Hasil benar: dialog dan riwayat menampilkan "NEXT_PUBLIC_UJI_ENABLED=true npm run typecheck" lengkap, status Selesai, dan toast "Build selesai." muncul.
  - Lulus: [x]
6. Server memeriksa ulang variabel dan perintah
  - Langkah: Kirim `POST /api/terminal` dengan `action: 'build'` lewat alat uji API (header `x-bot-token`) tiga kali: `buildCommand: 'PATH=/tmp npm run build'`, `buildCommand: 'NEXT_PUBLIC_A=1 npm run dev'`, dan `buildCommand: 'NODE_ENV=production pnpm build'` tanpa `confirm`.
  - Hasil benar: dua yang pertama dijawab 400 (variabel tidak diizinkan, skrip berjalan terus). Yang ketiga dijawab 409 `needsConfirm` dan alasannya menyebut "NODE_ENV=production pnpm build".
  - Lulus: [x]

### Belum bisa diuji
butuh skrip di repo yang menampilkan nilai `process.env`, atau build `pnpm` sungguhan di VPS.

## Uji: url-uji
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error atau peringatan baru.
  - Lulus: [x]
3. Isian alamat dasar muncul untuk uji browser
  - Langkah: Tempel jawaban Claude yang berisi satu uji berawalan Chrome (atau Browser) untuk repo frontend, lalu buka langkah Catat hasil uji di Orkestrator.
  - Hasil benar: di atas daftar uji ada isian "Alamat dasar uji". Placeholder-nya berisi URL dev repo dari Pengaturan, atau `http://localhost:3000` bila Pengaturan kosong. Pada repo yang ujinya hanya perintah terminal, isian ini tidak tampil.
  - Lulus: [x]
4. Chrome memakai alamat dari isian
  - Langkah: Kosongkan URL dev repo di Pengaturan, ketik localhost:3000 di isian alamat dasar, lalu klik Jalankan di Chrome pada uji berawalan Chrome dengan langkah buka /tasks.
  - Hasil benar: Chrome terbuka di alamat http://localhost:3000/tasks, dan log di bawah daftar uji menyebut alamat dasar http://localhost:3000.
  - Lulus: [x]
5. Isian kosong memakai URL dev dari Pengaturan
  - Langkah: Isi URL dev repo di Pengaturan dengan http://localhost:3001, kosongkan isian alamat dasar, lalu jalankan uji Chrome yang sama.
  - Hasil benar: Chrome menuju http://localhost:3001 sesuai Pengaturan, tanpa perubahan dari perilaku lama.
  - Lulus: [x]
6. Alamat di luar localhost ditolak
  - Langkah: Ketik https://contoh.com di isian alamat dasar, lalu klik Jalankan di Chrome.
  - Hasil benar: Chrome tidak dibuka, dan log menampilkan pesan bahwa alamat harus ke localhost atau 127.0.0.1.
  - Lulus: [x]
7. Buka di browser memakai alamat dari isian
  - Langkah: Pada uji berawalan Browser (berkas uji-bot yang ada di repo), ketik localhost:4000 di isian alamat dasar, lalu klik Buka di browser.
  - Hasil benar: tab baru terbuka di alamat berawalan http://localhost:4000/ dan berakhiran #uji=paket.nomor&repo=id, uji berjalan, dan hasil Lulus atau Gagal ditandai otomatis di Orkestrator.
  - Lulus: [x]
8. Perilaku lama tetap jalan bila semua alamat kosong
  - Langkah: Kosongkan URL dev repo di Pengaturan dan isian alamat dasar, lalu klik Buka di browser pada uji berawalan Browser.
  - Hasil benar: tab baru terbuka di alamat bot ini (sama seperti sebelum perubahan) dan uji berjalan sampai hasilnya ditandai.
  - Lulus: [x]

## Uji: urluji
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error atau peringatan baru.
  - Lulus: [x]
3. Chrome memakai alamat dari isian Orkestrator
  - Langkah: Chrome: buka /tasks; tunggu login manual; lihat url "/tasks"; lihat teks "Tugas"; tanpa error console
  - Hasil benar: sebelum klik "Jalankan di Chrome", ketik `localhost:4000` di isian "Alamat dasar uji" (isian ada di atas daftar uji). Chrome terbuka di halaman Tugas bot, dan log di bawah daftar uji memuat baris "Alamat dasar: http://localhost:4000". Setelah login manual semua langkah berstatus LULUS.
  - Lulus: [x]
4. Isian kosong memakai URL dev dari Pengaturan
  - Langkah: Chrome: buka /tasks; tunggu login manual; lihat url "/tasks"; tanpa error console
  - Hasil benar: pastikan "URL dev / halaman uji" repo bot di Pengaturan berisi `http://localhost:4000` dan kosongkan isian "Alamat dasar uji". Klik "Jalankan di Chrome". Chrome menuju `http://localhost:4000/tasks` seperti sebelum perubahan, dan log tidak memuat baris "Alamat dasar".
  - Lulus: [x]
5. Alamat di luar localhost ditolak
  - Langkah: Chrome: buka /tasks; lihat teks "Tugas"
  - Hasil benar: ketik `https://contoh.com` di isian "Alamat dasar uji" lalu klik "Jalankan di Chrome". Chrome tidak dibuka dan log menampilkan pesan bahwa alamat harus ke localhost atau 127.0.0.1. Uji ini otomatis ditandai Gagal karena ditolak, jadi ubah manual ke Lulus bila penolakannya benar.
  - Lulus: [x]
6. Buka di browser memakai alamat dari isian
  - Langkah: Browser: jalankan uji-bot/urluji-6.json
  - Hasil benar: ketik `localhost:4000` di isian "Alamat dasar uji", lalu klik "Buka di browser". Tab baru terbuka di alamat berawalan `http://localhost:4000/` dan berakhiran `#uji=urluji.6&repo=bot`. Panel kecil di pojok layar menampilkan progres, dan hasil LULUS ditandai otomatis di Orkestrator. Log menyebut "Alamat tab: http://localhost:4000/#uji=...".
  - Lulus: [x]
7. Buka di browser tanpa isian alamat dasar
  - Langkah: Browser: jalankan uji-bot/urluji-7.json
  - Hasil benar: kosongkan isian "Alamat dasar uji", lalu klik "Buka di browser". Tab baru memakai URL dev repo bot dari Pengaturan (`http://localhost:4000`), uji berjalan, dan hasil LULUS ditandai otomatis.
  - Lulus: [x]

## Uji: tombol hapus folder .next
### BOT
1. Typecheck dan lint lulus
  - Langkah: `npm run typecheck`, lalu `npm run lint`
  - Hasil benar: kedua perintah selesai tanpa error (kode keluar 0).
  - Lulus: [x]
2. Tombol dan keterangannya tampil di kartu Git dan build
  - Langkah: Browser: jalankan uji-bot/terminal-next-2.json
  - Hasil benar: setelah kartu "Git dan build" dibuka, tombol "Hapus folder .next" dan teks `rm -rf .next` tampil, tanpa error console.
  - Lulus: [x]
3. Konfirmasi muncul dan Batal tidak menghapus apa pun
  - Langkah: Buka halaman Terminal, buka kartu "Git dan build", pilih repo yang server dev-nya tidak sedang berjalan, klik "Hapus folder .next", lalu klik Batal di dialog.
  - Hasil benar: dialog konfirmasi muncul dengan perintah `rm -rf .next` dan alasan tentang menghentikan server; setelah Batal, folder `.next` repo itu masih ada dan riwayat tidak bertambah.
  - Lulus: [x]
4. Hapus berhasil bila folder ada
  - Langkah: Pastikan repo yang dipilih punya folder `.next` (jalankan Build bila belum ada), klik "Hapus folder .next", lalu setujui di dialog.
  - Hasil benar: toast "Folder .next selesai dihapus." muncul, riwayat mencatat `rm -rf .next` berstatus Selesai dengan log `.next dihapus.`, dan folder `.next` sudah tidak ada di repo.
  - Lulus: [x]
5. Folder tidak ada tetap lulus
  - Langkah: Klik "Hapus folder .next" lagi di repo yang sama dan setujui di dialog.
  - Hasil benar: riwayat berstatus Selesai dengan log `.next tidak ada, tidak ada yang dihapus.`
  - Lulus: [x]
6. Isian bebas tetap menolak rm
  - Langkah: Di card Terminal, ketik `rm -rf .next` di isian Perintah.
  - Hasil benar: muncul pesan penolakan merah dan tombol Jalankan nonaktif.
  - Lulus: [x]

## Uji: catatan-uji-tersimpan
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: perintah selesai tanpa error tipe.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: perintah selesai tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Catatan bertahan setelah refresh
  - Langkah: Tempel jawaban Claude yang berisi beberapa uji di langkah 1, tandai uji nomor 1 Lulus dan nomor 2 Gagal, lalu refresh halaman dan login lagi bila diminta.
  - Hasil benar: kartu Catat hasil uji langsung menampilkan semua uji tadi, nomor 1 berstatus Lulus dan nomor 2 berstatus Gagal, tanpa menempel ulang.
  - Lulus: [x]
4. Catatan terpisah per project
  - Langkah: Dengan catatan dari uji 3 masih ada, pindah ke tab project lain, lihat kartu Catat hasil uji, lalu kembali ke tab project semula.
  - Hasil benar: tab project lain tidak menampilkan catatan itu (atau menampilkan catatannya sendiri), dan tab semula masih menampilkan catatan beserta statusnya.
  - Lulus: [x]
5. Jawaban baru menimpa catatan
  - Langkah: Tempel jawaban Claude lain yang berisi uji berbeda di langkah 1.
  - Hasil benar: daftar uji berganti ke yang baru, semua status kosong (belum dicek), dan setelah refresh yang tampil tetap daftar baru.
  - Lulus: [x]
6. Jawaban tanpa uji tidak menghapus catatan
  - Langkah: Tempel teks yang tidak memuat uji (misalnya hanya satu blok kode), lihat kartu Catat hasil uji.
  - Hasil benar: daftar uji dan statusnya yang lama masih tampil.
  - Lulus: [x]
7. Tombol Bersihkan catatan
  - Langkah: Klik Bersihkan catatan di header kartu Catat hasil uji, lalu refresh halaman.
  - Hasil benar: muncul toast catatan dibersihkan, daftar uji kosong ("Belum ada uji"), dan setelah refresh tetap kosong.
  - Lulus: [x]
8. Bersihkan di kartu Jawaban tidak menghapus catatan
  - Langkah: Buat catatan dengan satu uji berstatus Lulus, lalu klik tombol Bersihkan di kartu Jawaban Claude (langkah 1).
  - Hasil benar: kotak teks kosong, tetapi daftar uji dan status Lulus di kartu Catat hasil uji tetap ada.
  - Lulus: [x]
9. Catat hasil setelah refresh
  - Langkah: Buat catatan dengan status, refresh halaman, klik Catat hasil tanpa menempel ulang, lalu buka berkas catatan uji repo.
  - Hasil benar: toast sukses muncul dan berkas catatan uji berisi uji dan status dari catatan tersimpan.
  - Lulus: [x]

## Uji: catatan-uji-di-repo
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: perintah selesai tanpa error tipe.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: perintah selesai tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Catatan tertulis ke folder repo
  - Langkah: Tempel jawaban Claude yang berisi beberapa uji untuk satu repo, tandai uji nomor 1 Lulus dan nomor 2 Gagal, lalu buka halaman Editor dan lihat berkas `uji-catatan.json` di akar repo itu.
  - Hasil benar: berkas ada, berisi daftar uji dan status nomor 1 true serta nomor 2 false.
  - Lulus: [x]
4. Catatan bertahan setelah refresh
  - Langkah: Refresh halaman Orkestrator dan login lagi bila diminta.
  - Hasil benar: tulisan "Memuat catatan uji..." sekilas, lalu kartu Catat hasil uji menampilkan semua uji dengan status tadi tanpa menempel ulang.
  - Lulus: [x]
5. Catatan terbaca di perangkat atau browser lain
  - Langkah: Buka bot di browser lain (atau profil browser lain) lalu login ke project yang sama.
  - Hasil benar: kartu Catat hasil uji langsung menampilkan daftar uji dan status yang sama.
  - Lulus: [x]
6. Catatan terpisah per project
  - Langkah: Pindah ke tab project lain lalu kembali ke tab semula.
  - Hasil benar: project lain tidak menampilkan catatan itu, dan tab semula masih menampilkan catatan beserta statusnya.
  - Lulus: [x]
7. Jawaban baru menimpa catatan
  - Langkah: Tempel jawaban Claude lain yang berisi uji berbeda, lalu lihat `uji-catatan.json` di Editor.
  - Hasil benar: daftar uji berganti ke yang baru, semua status kosong, dan isi berkas ikut berganti.
  - Lulus: [x]
8. Jawaban tanpa uji tidak menghapus catatan
  - Langkah: Tempel teks yang tidak memuat uji, lalu lihat kartu Catat hasil uji.
  - Hasil benar: daftar uji dan status lama masih tampil, berkas di repo tidak berubah.
  - Lulus: [x]
9. Bersihkan catatan menghapus berkas
  - Langkah: Klik Bersihkan catatan lalu buka tree Editor dan muat ulang daftar berkas repo.
  - Hasil benar: muncul toast catatan dibersihkan, daftar uji kosong, dan `uji-catatan.json` tidak ada lagi di repo.
  - Lulus: [x]
10. Bersihkan di kartu Jawaban tidak menghapus catatan
  - Langkah: Buat catatan dengan satu uji berstatus Lulus, lalu klik Bersihkan di kartu Jawaban Claude.
  - Hasil benar: kotak teks kosong, tetapi daftar uji, status Lulus, dan berkas di repo tetap ada.
  - Lulus: [x]

## Uji: hapus loading Buka di browser
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript, termasuk tidak ada sisa prop `runningUji`.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error atau peringatan baru.
  - Lulus: [x]
3. Tombol tidak berputar dan tombol lain tetap aktif
  - Langkah: Buka halaman Orkestrator, tempel jawaban berisi uji berlangkah `Browser: jalankan uji-bot/...json`, lalu klik "Buka di browser" pada salah satu uji.
  - Hasil benar: tab baru terbuka dan menjalankan uji. Tombol "Buka di browser" tidak menampilkan spinner. Tombol Play, Lulus, Gagal, Salin hasil uji, dan Catat hasil tetap bisa diklik selama menunggu.
  - Lulus: [x]
4. Hasil tetap ditandai otomatis
  - Langkah: Tunggu uji nomor 3 selesai di tab baru, lalu lihat kartu Catat hasil uji dan panel keluaran.
  - Hasil benar: panel keluaran memuat "Menunggu hasil..." lalu berganti menjadi `[Uji #n - LULUS]` atau `GAGAL` beserta lognya. Nomor ujinya ditandai Lulus atau Gagal sesuai hasil.
  - Lulus: [x]
5. Klik ganda tidak membuka dua tab
  - Langkah: Klik "Buka di browser" dua kali dengan cepat pada uji yang sama.
  - Hasil benar: hanya satu tab baru yang terbuka.
  - Lulus: [x]
6. Berkas uji tidak ada tetap ditolak dengan pesan
  - Langkah: Klik "Buka di browser" pada uji yang berkas `uji-bot/<paket>-<nomor>.json`-nya tidak ada di repo.
  - Hasil benar: tab kosong yang sempat terbuka tertutup lagi, dan panel keluaran menampilkan `[ERROR uji #n]` dengan pesan berkas tidak ada. Tombol tidak berputar.
  - Lulus: [x]

## Uji: Akun Google
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: perintah selesai tanpa error tipe.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: perintah selesai tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Tambah email lalu tandai
  - Langkah: Browser: jalankan uji-bot/akungoogle-3.json
  - Hasil benar: email uji-bot@example.com muncul di daftar dengan tulisan "Belum pernah ditandai", lalu setelah diklik tampil "Terakhir ditandai" dan kotak tercentang. Email ini tertinggal di daftar, jadi hapus lewat ikon sampah (uji 8). Bila email sudah ada dari uji sebelumnya, hapus dulu.
  - Lulus: [x]
4. Tanggal dan jam tersimpan di file
  - Langkah: Buka modal Akun Google, tandai satu email, tutup modal, muat ulang halaman, lalu buka modal lagi. Buka juga berkas akun-google.json di akar repo BOT.
  - Hasil benar: centang dan tulisan "Terakhir ditandai: tanggal dan jam" masih ada setelah muat ulang. Berkas berisi email itu dengan markedAt terisi dan active true.
  - Lulus: [x]
5. Mematikan centang lewat klik
  - Langkah: Klik centang email yang sedang aktif sampai kosong.
  - Hasil benar: centang mati, tulisan berubah menjadi "Terakhir ditandai: tanggal dan jam · nonaktif", tanggal tidak hilang. Di berkas akun-google.json, active menjadi false dan markedAt tetap ada.
  - Lulus: [x]
6. Tanda mati sendiri setelah 5 jam
  - Langkah: Tandai satu email. Tutup modal. Di berkas akun-google.json (lewat halaman Editor atau editor teks), ubah markedAt email itu ke waktu lebih dari 5 jam lalu (misalnya mundurkan hari), simpan, lalu buka modal lagi.
  - Hasil benar: centang email itu mati dan tulisan memuat "nonaktif" dengan tanggal lama tetap tampil. Berkas ikut diperbarui menjadi active false. Email yang ditandai kurang dari 5 jam lalu tetap tercentang.
  - Lulus: [x]
7. Email salah dan email ganda ditolak
  - Langkah: Isi "bukan-email" lalu klik Tambah. Setelah itu tambah email yang sudah ada di daftar (huruf besar kecil beda juga dicoba).
  - Hasil benar: email tanpa format benar ditolak dengan pesan "Format email tidak valid.", email yang sudah ada ditolak dengan "Email sudah ada di daftar.", daftar tidak bertambah, dan isian tidak dikosongkan.
  - Lulus: [x]
8. Hapus email
  - Langkah: Klik ikon sampah di baris uji-bot@example.com.
  - Hasil benar: baris hilang dari daftar dan dari berkas akun-google.json, muncul toast "Email dihapus.".
  - Lulus: [x]
9. Tombol di semua halaman dan modal tertutup dengan benar
  - Langkah: Buka halaman Tugas lalu klik tombol Akun Google di samping Keluar. Tutup dengan tombol X, buka lagi lalu tutup dengan Esc, buka lagi lalu tutup dengan klik di luar kotak. Ulangi dengan lebar layar 375px.
  - Hasil benar: tombol dan modal ada di halaman Tugas, ketiga cara menutup bekerja, dan di 375px tidak ada geser samping, tombol hanya berupa ikon, dan isian serta kotak centang mudah diketuk.
  - Lulus: [x]

## Uji: Login Postman banyak akun
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error atau peringatan lint.
  - Lulus: [x]
3. Bagian Akun login tampil di Pengaturan login
  - Langkah: Browser: jalankan uji-bot/loginakun-3.json
  - Hasil benar: halaman Postman terbuka, klik Pengaturan login memunculkan teks "Akun login", tanpa error console. Tidak ada data yang berubah, jadi tidak perlu dibersihkan.
  - Lulus: [x]
4. Simpan dua akun lalu muncul dua tombol
  - Langkah: Buka halaman Postman dan buka collection yang punya request login. Klik Pengaturan login, pilih request login, dan isi pemetaan respons (mis. data.access_token ke token) bila belum. Di bagian Akun login, ubah nama akun pertama menjadi "Login si A" dengan variabel env email_a dan password_a. Klik Tambah akun, isi nama "Login si B" dengan variabel env email_b dan password_b, lalu klik Simpan pengaturan login.
  - Hasil benar: muncul pesan "Pengaturan login tersimpan." dan di panel login ada dua tombol, "Login si A" dan "Login si B", menggantikan tombol "Login ke Local".
  - Lulus: [x]
5. Klik tombol akun mengisi env dan berganti akun tanpa edit env
  - Langkah: Klik "Login si B" saat email_b dan password_b belum ada di env Local. Isi email dan password akun B di kotak yang muncul, lalu klik Simpan dan login. Setelah berhasil, klik "Login si A" (isi juga bila diminta), lalu buka Variabel env dan lihat nilai token dan variabel email_a, password_a, email_b, password_b.
  - Hasil benar: kotak isian muncul hanya untuk akun yang env-nya kosong. Login berhasil dengan pesan menyebut nama akun, token di env berubah mengikuti akun yang terakhir diklik, dan keempat variabel email dan password tetap ada tanpa diubah manual.
  - Lulus: [x]
6. Nama tombol ganda ditolak
  - Langkah: Di Pengaturan login, ubah nama akun kedua menjadi sama dengan akun pertama ("Login si A"), lalu klik Simpan pengaturan login.
  - Hasil benar: muncul pesan merah bahwa nama tombol dipakai dua kali, pengaturan tidak tersimpan, dan setelah nama diganti kembali simpan berhasil.
  - Lulus: [x]
7. Pengaturan lama tanpa akun tetap jalan
  - Langkah: Matikan atau tahan dulu aksi lain di halaman Postman, lalu buka berkas `postman-env/<idTab>.json` project aktif di Editor dan hapus kunci `accounts` di bagian `login` (simpan salinannya dulu). Muat ulang halaman Postman.
  - Hasil benar: panel login menampilkan satu tombol "Login ke Local" dan klik tombol itu tetap login memakai variabel `identity` dan `password` seperti sebelumnya. Kembalikan berkasnya setelah uji.
  - Lulus: [x]

## Uji: postman-folder-header
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: Perintah selesai tanpa error tipe.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: Perintah selesai tanpa error dan tanpa peringatan baru.
  - Lulus: [x]
3. Form folder baru bisa dibuka dan dibatalkan
  - Langkah: Browser: jalankan uji-bot/postman-folder-header-3.json
  - Hasil benar: Syarat awal: di tab project aktif sudah ada collection yang terbuka. Tombol "Folder baru" membuka kartu "Folder baru di akar collection", Batal menutupnya, dan tidak ada error console. Tidak ada data yang berubah.
  - Lulus: [x]
4. Tambah folder di akar collection
  - Langkah: Buka halaman Postman dengan satu collection terbuka, klik "Folder baru", isi nama "Uji Folder", klik "Tambah folder".
  - Hasil benar: Muncul pesan "Folder "Uji Folder" ditambahkan ...". Folder "Uji Folder" tampil di daftar kiri dengan hitungan 0 walau belum punya request, dan berkas collection di repo BE punya item `{ "name": "Uji Folder", "item": [] }` di akhir daftar teratas. Request lain tidak bergeser. Pembersihan: kembalikan berkas collection di repo BE dengan `git checkout` pada berkas itu.
  - Lulus: [x]
5. Tambah subfolder dan tolak nama ganda
  - Langkah: Klik ikon folder-plus di judul "Uji Folder", isi nama "Anak", klik "Tambah folder". Ulangi dengan nama "anak" (huruf kecil).
  - Hasil benar: Pertama berhasil dan "Anak" tampil di dalam "Uji Folder". Kedua ditolak dengan pesan folder sudah ada, tanpa menulis ulang berkas. Pembersihan sama dengan uji 4.
  - Lulus: [x]
6. Tambah request ke folder kosong
  - Langkah: Klik tombol plus di judul folder "Anak", isi nama "Cek", metode GET, URL "{{base_url}}/api/uji", klik "Tambah request".
  - Hasil benar: Request GET "Cek" muncul di folder "Anak" dan langsung terpilih di detail. Pembersihan: kembalikan berkas collection dengan `git checkout`.
  - Lulus: [x]
7. Pasang token di request yang sudah ada dan simpan
  - Langkah: Pilih satu request, klik "Pasang token", lalu klik "Simpan". Muat ulang halaman dan pilih request yang sama.
  - Hasil benar: Muncul baris header Authorization dengan nilai Bearer {{token}} dan centang aktif, dan {{token}} muncul di "Variabel di endpoint ini". Setelah Simpan dan muat ulang, header tetap ada di detail dan di berkas collection repo BE. Pembersihan: kembalikan berkas collection dengan `git checkout`.
  - Lulus: [x]
8. Lepas token lalu jalankan
  - Langkah: Di request yang sama klik "Lepas token", klik "Jalankan", lalu lihat bagian Hasil terakhir.
  - Hasil benar: Centang header Authorization mati tetapi barisnya tetap ada, tombol berubah kembali menjadi "Pasang token", dan header Authorization tidak ikut terkirim di hasil request. Klik "Pasang token" lagi lalu "Jalankan": header terkirim dengan nilai token env.
  - Lulus: [x]
9. Header kustom di request GET
  - Langkah: Pilih request GET, klik "Header", isi nama "X-Uji" dan nilai "1", klik "Jalankan", lalu lihat hasil terakhir. Hapus baris itu dengan ikon tempat sampah.
  - Hasil benar: Header X-Uji terlihat di request headers hasil Play. Setelah baris dihapus dan Simpan, header hilang dari collection.
  - Lulus: [x]
10. Header di form request baru
  - Langkah: Buka form request baru di sebuah folder, isi nama "Uji Header", metode POST, URL, klik "Pasang token", klik "Header" dan isi X-Uji dengan nilai 2, lalu "Tambah request".
  - Hasil benar: Request tertulis di collection dengan header Content-Type application/json (otomatis), Authorization Bearer {{token}}, dan X-Uji 2. Pembersihan: hapus request lewat tombol tempat sampah.
  - Lulus: [x]
11. Peringatan token asli
  - Langkah: Di sebuah request, ubah nilai header Authorization menjadi teks tanpa kurung kurawal, misalnya "Bearer abc".
  - Hasil benar: Muncul peringatan merah bahwa nilai rahasia terlihat seperti teks asli dan sebaiknya memakai variabel env. Jangan menyimpan perubahan ini; klik "Kembalikan ke isi collection".
  - Lulus: [x]

## Uji: Login Postman, request berbeda per akun
### BOT
1. Typecheck bersih
  - Langkah: `npm run typecheck`
  - Hasil benar: Tidak ada error TypeScript.
  - Lulus: [x]
2. Lint bersih
  - Langkah: `npm run lint`
  - Hasil benar: Tidak ada error atau peringatan lint.
  - Lulus: [x]
3. Pengaturan lama tetap jalan
  - Langkah: Buka halaman Postman dengan pengaturan login yang sudah tersimpan sebelum perubahan ini, lalu klik tombol akun yang ada.
  - Hasil benar: Login berhasil seperti sebelumnya. Tombol dan variabel env tidak berubah, dan kotak centang "Request login khusus" belum tercentang.
  - Lulus: [x]
4. Akun dengan request login lain
  - Langkah: Buka Pengaturan login, tambah akun baru, centang "Request login khusus akun ini", pilih request login yang berbeda, lalu Simpan pengaturan login dan klik tombol akun itu.
  - Hasil benar: Pengaturan tersimpan. Login memakai request yang dipilih untuk akun itu, dan akun lain tetap memakai request bawaan.
  - Lulus: [x]
5. Field dan pemetaan sama atau berbeda
  - Langkah: Pada akun dengan request khusus, biarkan pemetaan kosong lalu login. Setelah itu isi pemetaan khusus dengan path dan env berbeda, simpan, dan login lagi.
  - Hasil benar: Pemetaan kosong menulis ke env sesuai pemetaan bawaan. Pemetaan khusus menulis ke variabel env yang diisi di akun itu.
  - Lulus: [x]
6. Simpan tanpa memilih request khusus ditolak
  - Langkah: Centang "Request login khusus" pada satu akun, jangan pilih request, lalu klik Simpan pengaturan login.
  - Hasil benar: Muncul pesan bahwa request login untuk akun itu harus dipilih, dan tidak ada yang tersimpan.
  - Lulus: [x]
7. Pengaturan tetap terbaca setelah refresh
  - Langkah: Simpan pengaturan dengan satu akun khusus, muat ulang halaman Postman, lalu buka Pengaturan login.
  - Hasil benar: Kotak centang dan request khusus akun itu masih terisi sesuai yang disimpan.
  - Lulus: [x]

## Uji: login Postman variabel token per akun
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: perintah selesai tanpa error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: perintah selesai tanpa error lint.
  - Lulus: [x]
3. Akun tanpa pilihan khusus tetap memakai pemetaan bawaan
  - Langkah: Buka halaman Postman, buka Pengaturan login, pastikan akun yang sudah ada tidak mencentang "Simpan token ke variabel env berbeda", simpan, lalu klik tombol login akun itu.
  - Hasil benar: login berhasil dan token tersimpan ke variabel bawaan (mis. token) seperti sebelumnya.
  - Lulus: [x]
4. Akun customer menyimpan token ke token_customer
  - Langkah: Di Pengaturan login, pada akun customer centang "Simpan token ke variabel env berbeda", ganti nama variabel env tujuan menjadi token_customer, simpan, lalu klik tombol login akun customer.
  - Hasil benar: pesan berhasil menyebut token_customer, variabel token_customer di env berisi token baru, dan variabel token bawaan tidak berubah.
  - Lulus: [x]
5. Dua akun boleh memakai variabel yang sama
  - Langkah: Atur dua akun agar sama-sama menyimpan token ke token_customer, simpan, lalu klik tombol login kedua akun bergantian.
  - Hasil benar: simpan tidak ditolak, dan token_customer berisi token akun yang terakhir diklik.
  - Lulus: [x]
6. Pilihan khusus yang dibiarkan kosong ditolak
  - Langkah: Centang "Simpan token ke variabel env berbeda" pada satu akun, hapus semua baris pemetaannya, lalu klik Simpan pengaturan login.
  - Hasil benar: muncul pesan merah yang menyebut nama akun dan meminta mengisi pemetaan atau mematikan pilihan; pengaturan tidak tersimpan.
  - Lulus: [x]
7. Mematikan centang mengembalikan akun ke pemetaan bawaan
  - Langkah: Pada akun yang tadi menyimpan ke token_customer, hilangkan centang pilihan variabel env berbeda, simpan, lalu klik tombol login akun itu.
  - Hasil benar: token tersimpan ke variabel bawaan lagi, dan token_customer tidak ikut berubah.
  - Lulus: [x]
8. Pengaturan tersimpan terbaca lagi setelah refresh
  - Langkah: Setelah uji 4 disimpan, muat ulang halaman Postman lalu buka Pengaturan login.
  - Hasil benar: akun customer masih tercentang dan menampilkan pemetaan ke token_customer.
  - Lulus: [x]
9. Akun dengan request login khusus tetap jalan dengan variabel khusus
  - Langkah: Pada akun yang memakai request login khusus, centang variabel env berbeda dengan tujuan token_admin_baru, simpan, lalu klik tombol loginnya.
  - Hasil benar: login berhasil dan token tersimpan ke token_admin_baru.
  - Lulus: [x]

## Uji: login Postman variabel token per akun
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: perintah selesai tanpa error tipe.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: perintah selesai tanpa error lint.
  - Lulus: [x]
3. Akun tanpa pilihan khusus tetap memakai pemetaan bawaan
  - Langkah: Buka halaman Postman, buka Pengaturan login, pastikan akun yang sudah ada tidak mencentang "Simpan token ke variabel env berbeda", simpan, lalu klik tombol login akun itu.
  - Hasil benar: login berhasil dan token tersimpan ke variabel bawaan (mis. token) seperti sebelumnya.
  - Lulus: [x]
4. Akun customer menyimpan token ke token_customer
  - Langkah: Di Pengaturan login, pada akun customer centang "Simpan token ke variabel env berbeda", ganti nama variabel env tujuan menjadi token_customer, simpan, lalu klik tombol login akun customer.
  - Hasil benar: pesan berhasil menyebut token_customer, variabel token_customer di env berisi token baru, dan variabel token bawaan tidak berubah.
  - Lulus: [x]
5. Dua akun boleh memakai variabel yang sama
  - Langkah: Atur dua akun agar sama-sama menyimpan token ke token_customer, simpan, lalu klik tombol login kedua akun bergantian.
  - Hasil benar: simpan tidak ditolak, dan token_customer berisi token akun yang terakhir diklik.
  - Lulus: [x]
6. Pilihan khusus yang dibiarkan kosong ditolak
  - Langkah: Centang "Simpan token ke variabel env berbeda" pada satu akun, hapus semua baris pemetaannya, lalu klik Simpan pengaturan login.
  - Hasil benar: muncul pesan merah yang menyebut nama akun dan meminta mengisi pemetaan atau mematikan pilihan; pengaturan tidak tersimpan.
  - Lulus: [x]
7. Mematikan centang mengembalikan akun ke pemetaan bawaan
  - Langkah: Pada akun yang tadi menyimpan ke token_customer, hilangkan centang pilihan variabel env berbeda, simpan, lalu klik tombol login akun itu.
  - Hasil benar: token tersimpan ke variabel bawaan lagi, dan token_customer tidak ikut berubah.
  - Lulus: [x]
8. Pengaturan tersimpan terbaca lagi setelah refresh
  - Langkah: Setelah uji 4 disimpan, muat ulang halaman Postman lalu buka Pengaturan login.
  - Hasil benar: akun customer masih tercentang dan menampilkan pemetaan ke token_customer.
  - Lulus: [x]
9. Akun dengan request login khusus tetap jalan dengan variabel khusus
  - Langkah: Pada akun yang memakai request login khusus, centang variabel env berbeda dengan tujuan token_admin_baru, simpan, lalu klik tombol loginnya.
  - Hasil benar: login berhasil dan token tersimpan ke token_admin_baru.
  - Lulus: [x]

## Uji: deploy-laravel
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error atau peringatan baru.
  - Lulus: [x]
3. Tombol Deploy Laravel tampil di repo Laravel
  - Langkah: Browser: jalankan uji-bot/deploylaravel-3.json
  - Hasil benar: kartu "Git dan build" terbuka dan memuat teks "Deploy Laravel", tanpa error console. Uji ini hanya lulus bila repo pertama di project aktif bertipe Laravel atau PHP.
  - Lulus: [x]
4. Tombol tidak tampil di repo Node
  - Langkah: Buka halaman Terminal, pilih repo bertipe Node (mis. repo bot ini), lalu buka kartu "Git dan build" lewat tombol Buka.
  - Hasil benar: tidak ada tombol "Deploy Laravel" di kartu itu.
  - Lulus: [x]
5. Perintah bebas tetap menolak sudo
  - Langkah: Di card Terminal, ketik `sudo systemctl reload php8.3-fpm` di isian Perintah, jangan dijalankan.
  - Hasil benar: muncul pesan merah penolakan di bawah isian dan tombol Jalankan nonaktif.
  - Lulus: [x]
6. Sudo belum diatur: gagal cepat dan aman
  - Langkah: Di VPS, sebelum aturan sudoers dibuat, pilih repo Laravel, klik Deploy Laravel lalu Ya/Konfirmasi di dialog.
  - Hasil benar: dalam beberapa detik riwayat berstatus Gagal, log memuat pesan sudo meminta kata sandi, dan hanya langkah `migrate --force` yang tercatat (langkah lain tidak dijalankan).
  - Lulus: [x]
7. Deploy penuh berhasil di VPS
  - Langkah: Di VPS setelah aturan sudoers dibuat, klik Deploy Laravel lalu konfirmasi.
  - Hasil benar: satu entri riwayat berstatus Selesai dengan penanda `$ perintah` untuk kesebelas langkah, kode keluar 0, dan muncul toast "Deploy Laravel selesai." Bersihkan: tidak ada.
  - Lulus: [x]

## Uji: deploy-laravel
### BOT
1. Typecheck lulus
  - Langkah: `npm run typecheck`
  - Hasil benar: tidak ada error TypeScript.
  - Lulus: [x]
2. Lint lulus
  - Langkah: `npm run lint`
  - Hasil benar: tidak ada error atau peringatan baru.
  - Lulus: [x]
3. Tombol Deploy Laravel tampil di repo Laravel
  - Langkah: Browser: jalankan uji-bot/deploylaravel-3.json
  - Hasil benar: kartu "Git dan build" terbuka dan memuat teks "Deploy Laravel", tanpa error console. Uji ini hanya lulus bila repo pertama di project aktif bertipe Laravel atau PHP.
  - Lulus: [x]
4. Tombol tidak tampil di repo Node
  - Langkah: Buka halaman Terminal, pilih repo bertipe Node (mis. repo bot ini), lalu buka kartu "Git dan build" lewat tombol Buka.
  - Hasil benar: tidak ada tombol "Deploy Laravel" di kartu itu.
  - Lulus: [x]
5. Perintah bebas tetap menolak sudo
  - Langkah: Di card Terminal, ketik `sudo systemctl reload php8.3-fpm` di isian Perintah, jangan dijalankan.
  - Hasil benar: muncul pesan merah penolakan di bawah isian dan tombol Jalankan nonaktif.
  - Lulus: [x]
6. Sudo belum diatur: gagal cepat dan aman
  - Langkah: Di VPS, sebelum aturan sudoers dibuat, pilih repo Laravel, klik Deploy Laravel lalu Ya/Konfirmasi di dialog.
  - Hasil benar: dalam beberapa detik riwayat berstatus Gagal, log memuat pesan sudo meminta kata sandi, dan hanya langkah `migrate --force` yang tercatat (langkah lain tidak dijalankan).
  - Lulus: [x]
7. Deploy penuh berhasil di VPS
  - Langkah: Di VPS setelah aturan sudoers dibuat, klik Deploy Laravel lalu konfirmasi.
  - Hasil benar: satu entri riwayat berstatus Selesai dengan penanda `$ perintah` untuk kesebelas langkah, kode keluar 0, dan muncul toast "Deploy Laravel selesai." Bersihkan: tidak ada.
  - Lulus: [x]

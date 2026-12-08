# Buku Manual Aplikasi Distribusi Frozen Food

Panduan lengkap fitur dan konfigurasi untuk **owner**, **admin**, **keuangan**, **gudang**, dan **sales**.

> **Catatan tentang gambar.** Semua tangkapan layar dibuat dari aplikasi yang berjalan dengan **data contoh fiktif** (usaha "Beku Jaya Distribusi", pelanggan, produk, dan angka rekaan). Bukan data usaha Anda. Tampilan di aplikasi Anda sama, hanya isinya berbeda.

## Daftar isi

1. [Mengenal aplikasi](#1-mengenal-aplikasi)
2. [Masuk, keluar, dan ganti kata sandi](#2-masuk-keluar-dan-ganti-kata-sandi)
3. [Peran dan hak akses](#3-peran-dan-hak-akses)
4. [Mengenal tampilan](#4-mengenal-tampilan)
5. [Menyiapkan usaha (pertama kali)](#5-menyiapkan-usaha-pertama-kali)
6. [Mengelola pengguna (khusus owner)](#6-mengelola-pengguna-khusus-owner)
7. [Mode "Lihat sebagai" (khusus owner)](#7-mode-lihat-sebagai-khusus-owner)
8. [Data utama: gudang, produk, pelanggan, pemasok, harga](#8-data-utama)
9. [Pembelian dan penerimaan barang](#9-pembelian-dan-penerimaan-barang)
10. [Stok per batch](#10-stok-per-batch)
11. [Penjualan: order, picking, surat jalan, faktur](#11-penjualan)
12. [Retur penjualan](#12-retur-penjualan)
13. [Piutang, pembayaran, dan pengingat WhatsApp](#13-piutang-pembayaran-dan-pengingat-whatsapp)
14. [Biaya operasional](#14-biaya-operasional)
15. [Laporan](#15-laporan)
16. [Memasang aplikasi di HP atau komputer (PWA)](#16-memasang-aplikasi-pwa)
17. [Konfigurasi teknis (Supabase dan Vercel)](#17-konfigurasi-teknis)
18. [Tanya jawab dan pemecahan masalah](#18-tanya-jawab-dan-pemecahan-masalah)

---

## 1. Mengenal aplikasi

Aplikasi ini membantu usaha distribusi frozen food mengelola:

- **Stok per batch** dengan urutan keluar **FEFO** (batch yang paling cepat kedaluwarsa keluar lebih dulu), termasuk produk **berat variabel** (karton ditimbang satu per satu).
- **Pembelian**: pesanan ke pemasok (PO) dan penerimaan barang, dengan pencatatan suhu, tanggal kedaluwarsa, dan harga pokok (HPP).
- **Penjualan**: order, persetujuan kredit, picking, surat jalan PDF, faktur PDF.
- **Piutang**: pembayaran dan alokasi ke faktur, kuitansi, dan pengingat lewat WhatsApp.
- **Biaya** operasional dan **laporan** laba rugi, aging piutang, nilai stok, dan batch hampir kedaluwarsa.
- Bisa dipasang seperti aplikasi di HP, tablet, atau komputer (PWA).

Alur kerja harian secara ringkas:

```
Pemasok ──PO──▶ Terima barang ──▶ Stok per batch ──▶ Order pelanggan
                                                         │
                         Bayar ◀── Faktur ◀── Surat jalan ◀── Picking (FEFO)
```

![Beranda owner](img/02-beranda.png)

---

## 2. Masuk, keluar, dan ganti kata sandi

**Pendaftaran mandiri tidak tersedia.** Setiap akun dibuat oleh owner (lihat [bagian 6](#6-mengelola-pengguna-khusus-owner)).

![Halaman masuk](img/01-masuk.png)

**Masuk**

1. Buka alamat aplikasi Anda, misalnya `https://apps-frozen.vercel.app`.
2. Isi **Email** dan **Kata sandi**, lalu tekan **Masuk**.
3. Jika akun baru atau kata sandinya baru diatur ulang, Anda langsung diarahkan ke halaman **Ganti kata sandi**. Kata sandi sementara dari owner wajib diganti sebelum bisa memakai aplikasi.
4. Jika muncul pesan *Akun Anda tidak aktif*, hubungi owner.

![Ganti kata sandi](img/16-ganti-sandi.png)

**Mengganti kata sandi sendiri:** menu samping (atau **Menu** di HP) → **Ganti kata sandi**. Gunakan minimal 10 karakter.

**Keluar:** menu samping → **Keluar**. Selalu keluar bila memakai perangkat bersama.

Tampilan masuk di HP:

![Masuk di HP](img/01-masuk-hp.png)

---

## 3. Peran dan hak akses

Setiap akun punya satu peran. Menu yang tampil mengikuti peran, dan database juga menolak aksi yang tidak diizinkan (bukan sekadar menyembunyikan menu).

| Menu | Owner | Admin | Keuangan | Gudang | Sales |
|---|:-:|:-:|:-:|:-:|:-:|
| Beranda | ✔ | ✔ | ✔ | ✔ | ✔ |
| Penjualan | ✔ | ✔ | ✔ | ✔ | ✔ |
| Stok | ✔ | ✔ | ✔ | ✔ | ✔ |
| Piutang | ✔ | ✔ | ✔ | – | ✔ |
| Pembelian | ✔ | ✔ | ✔ | ✔ | – |
| Produk | ✔ | ✔ | ✔ | ✔ | ✔ |
| Pelanggan | ✔ | ✔ | ✔ | ✔ | ✔ |
| Pemasok | ✔ | ✔ | ✔ | ✔ | – |
| Daftar harga | ✔ | ✔ | ✔ | – | – |
| Gudang (lokasi) | ✔ | ✔ | – | – | – |
| Biaya | ✔ | ✔ | ✔ | – | – |
| Laporan | ✔ | ✔ | ✔ | – | – |
| Pengaturan dan Pengguna | ✔ | – | – | – | – |

Ringkasan tugas tiap peran:

- **Owner**: seluruh fitur, mengatur usaha, mengelola pengguna, dan boleh "Lihat sebagai" peran lain.
- **Admin**: mengelola data utama, pembelian (termasuk mengisi harga beli), membuat dan menyetujui order, picking, menerbitkan faktur, retur, dan laporan.
- **Keuangan**: melihat faktur, mencatat pembayaran dan piutang, biaya, laporan, serta melihat harga beli dan HPP. Keuangan tidak membuat order dan tidak menerbitkan faktur.
- **Gudang**: menerima barang, stok (opname, buang, pindah lokasi), picking, dan surat jalan. Gudang tidak melihat faktur, harga, atau piutang.
- **Sales**: membuat order, melihat stok, produk, pelanggan, dan piutang. Hanya owner, admin, dan keuangan yang boleh melihat **harga beli dan HPP**.

Rincian per aksi:

| Aksi | Siapa |
|---|---|
| Membuat order | Owner, admin, sales |
| Menyetujui atau membatalkan order | Owner, admin |
| Picking dan surat jalan | Owner, admin, gudang |
| Menerbitkan faktur, retur, membatalkan faktur | Owner, admin |
| Mencatat pembayaran | Owner, admin, keuangan |
| Mengisi harga beli di PO dan penerimaan | Owner, admin |
| Menyimpan dan mengonfirmasi penerimaan | Owner, admin, gudang |
| Opname, buang, pindah stok | Owner, admin, gudang |

Tampilan beranda berbeda menurut peran. Berikut contohnya:

| Gudang (HP) | Sales (HP) | Keuangan (tablet) |
|---|---|---|
| ![](img/31-hp-gudang-beranda.png) | ![](img/30-hp-sales-beranda.png) | ![](img/32-tablet-keuangan-beranda.png) |

---

## 4. Mengenal tampilan

Tampilan aplikasi memakai gaya **kaca (glassmorphism)**: panel semi-transparan dengan latar yang sedikit buram, garis tepi putih tipis, sudut membulat besar, dan bayangan lembut di atas latar gradasi hijau muda. Warna utamanya **hijau hutan** (tombol utama dan menu yang sedang dibuka) dan **oranye** (aksi cepat **Order baru**). Huruf memakai Plus Jakarta Sans. Teks dibuat kontras dan tidak dipotong: judul, nama usaha, nama produk, dan nama pelanggan yang panjang akan turun ke baris berikutnya, bukan hilang dengan tanda "...".

Aplikasi menyesuaikan ukuran layar:

- **Desktop** (layar lebar): menu kaca melayang di sisi kiri. Menu yang sedang dibuka ditandai kapsul hijau. Menu bisa dilipat dengan **Lipat menu** supaya hanya tersisa ikon. Di bagian atas ada **bilah judul** kaca berisi nama halaman, pemilih **Lihat sebagai** (khusus owner), dan tombol oranye **Order baru**.
- **Tablet**: tata letak sama, menu samping otomatis ringkas (ikon saja).
- **HP**: di atas ada bilah judul (di Beranda: foto inisial dan sapaan, plus pemilih **Lihat sebagai** untuk owner). Di bawah ada **navigasi bawah** berbentuk kapsul kaca melayang berisi **Beranda**, **Penjualan**, tombol bulat hijau **+** di tengah, **Stok**, dan **Menu** (berisi Piutang, Pembelian, Produk, dan menu lainnya sesuai peran). Menu yang aktif ditandai kapsul putih bertulisan hijau. Tombol **+** membuka pintasan cepat sesuai peran: **Order baru**, **Terima barang**, **Catat bayar**, **Catat biaya**.

![Beranda owner di HP](img/33-hp-owner-beranda.png)

Halaman **Menu** di HP:

![Halaman Menu](img/17-lainnya.png)

**Tema:** pilih terang, gelap, atau ikuti perangkat lewat tiga tombol kecil di bagian bawah menu samping (di HP: lewat halaman **Menu**). Tema gelap memakai panel kaca gelap dengan aksen hijau muda.

![Tema gelap](img/23-tema-gelap.png)

**Beranda** dibuka dengan judul "Pantau usaha dalam satu layar", lalu **kartu hijau** berisi omzet bulan ini, laba kotor, piutang, dan tombol **Laporan** (oranye) serta **Piutang**. Untuk gudang dan peran tanpa akses keuangan, kartu ini menampilkan jumlah order menunggu dikirim. Di bawahnya ada **empat pintasan** (Order baru, Picking, Catat bayar, Terima barang, sesuai peran) dan daftar **Perlu perhatian** (batch hampir kedaluwarsa, produk di bawah minimum, piutang lewat jatuh tempo, order butuh persetujuan). Lebih ke bawah: Ringkasan, tren omzet, alur order, umur piutang, dan batch paling dekat kedaluwarsa. Kartu Ringkasan berisi omzet hari ini dan bulan ini, piutang lewat jatuh tempo, stok perlu perhatian, dan pesanan menunggu dikirim. Semua kartu menyesuaikan peran. Contoh: sales tidak melihat omzet seluruh usaha.

---

## 5. Menyiapkan usaha (pertama kali)

Urutan yang disarankan untuk owner:

1. **Pengaturan → Profil usaha** (bagian 5.1).
2. **Gudang dan lokasi**, termasuk satu lokasi **karantina** (bagian 8.1).
3. **Kategori** dan **produk** (bagian 8.2 sampai 8.4).
4. **Pelanggan**, **pemasok**, dan **daftar harga** (bagian 8.5 sampai 8.8).
5. **Pengguna** untuk admin, keuangan, gudang, dan sales (bagian 6).
6. Terima stok awal lewat **Pembelian → Penerimaan** (bagian 9).

### 5.1 Pengaturan usaha

Menu: **Pengaturan** (hanya owner). Halaman ini memuat tiga pintasan di atas (Pengguna dan peran, Templat pesan, Data usaha) dan formulir di bawahnya.

![Pengaturan](img/16-pengaturan.png)

| Bagian | Isi | Fungsi |
|---|---|---|
| **Profil usaha** | Nama usaha, telepon, alamat, logo (PNG/JPG/WebP maks. 1 MB) | Tampil di header aplikasi, faktur, surat jalan, dan kuitansi |
| **Pajak** | Centang **Usaha ini PKP**, NPWP, tarif PPN (%), pembilang dan penyebut DPP, PPh final (permil) | Bila PKP, faktur memuat DPP dan PPN. DPP = harga × pembilang ÷ penyebut (bawaan 11/12). PPh final 5 permil = 0,5%, dipakai di laporan rekap PPh |
| **Stok dan tagihan** | Zona waktu (WIB/WITA/WIT), suhu maksimal saat terima (°C), ambang kuning dan merah kedaluwarsa (hari), ambang tunggakan | Menentukan warna peringatan stok, batas suhu penerimaan, dan kapan piutang dianggap menunggak |
| **Info pembayaran di faktur** | Teks bebas, misalnya nama bank dan atas nama | Dicetak di faktur dan masuk ke pesan pengingat. Jangan isi data yang tidak ingin tercetak |
| **Awalan nomor dokumen** | PO, GR, SO, SJ, FKT, KWT, CN | Awalan nomor otomatis, misalnya `FKT/2026/00001` |

Tekan **Simpan pengaturan** setelah mengubah. Muncul tulisan *Pengaturan tersimpan.*

> Mengubah awalan hanya memengaruhi nomor dokumen baru.

### 5.2 Templat pesan pengingat

Menu: **Pengaturan → Templat pesan**. Templat dipakai di halaman piutang saat mengirim pengingat WhatsApp.

![Templat pesan](img/16-templat.png)

- **Kode**, **Nama templat**, **Urutan** (urutan di daftar pilihan), dan **Isi pesan**.
- Isi pesan boleh memuat penanda dalam kurung kurawal yang diganti otomatis: `{nama_pelanggan}`, `{nama_usaha}`, `{nomor_faktur}`, `{tgl_faktur}`, `{total}`, `{jatuh_tempo}`, `{sisa}`, `{hari_terlambat}`, `{sudah_dibayar}`, `{info_pembayaran}`, `{daftar_faktur}`, `{total_sisa}`. Penanda yang salah ketik dibiarkan apa adanya sehingga kelihatan di pratinjau.
- **Tambah templat** untuk membuat baru, **Simpan templat** untuk menyimpan.

---

## 6. Mengelola pengguna (khusus owner)

Menu: **Pengaturan → Pengguna dan peran**, atau langsung menu **Pengguna** di sisi kiri.

![Daftar pengguna](img/16-pengguna.png)

### 6.1 Menambah akun baru

1. Buka **Pengguna**.
2. Pada kartu **Tambah pengguna** isi **Nama**, **Email**, dan pilih **Peran** (Admin, Keuangan, Gudang, Sales, atau Owner).

   ![Isi formulir tambah pengguna](img/24-tambah-pengguna-isi.png)

3. Tekan **Buat pengguna**.
4. Muncul kotak kuning berisi **sandi sementara**. **Catat dan sampaikan ke orangnya sekarang**: sandi ini hanya tampil sekali dan tidak disimpan di mana pun.

   ![Sandi sementara](img/24-tambah-pengguna-sandi.png)

5. Orang tersebut masuk memakai email dan sandi sementara, lalu diminta membuat kata sandi baru.

Akun baru langsung muncul di daftar:

![Daftar pengguna setelah ditambah](img/24-pengguna-daftar.png)

### 6.2 Mengubah peran, mengatur ulang sandi, menonaktifkan

Pada tiap baris pengguna:

- **Simpan peran**: pilih peran baru lalu tekan tombolnya.
- **Atur ulang sandi**: membuat sandi sementara baru (tampil sekali). Pengguna wajib menggantinya saat masuk. Gunakan bila lupa sandi.

  ![Atur ulang sandi](img/24-atur-ulang-sandi.png)

- **Nonaktifkan** / **Aktifkan**: akun nonaktif tidak bisa masuk, datanya tetap tersimpan. Gunakan saat karyawan berhenti.

Aturan pengaman:

- Anda tidak bisa menonaktifkan akun Anda sendiri.
- Harus selalu ada **minimal satu owner aktif**.
- Hanya owner yang boleh mengelola pengguna.

> **Penting (teknis):** pembuatan akun memakai layanan server `admin-users` di Supabase. Bila tombol **Buat pengguna** menampilkan *Layanan pengguna tidak dapat dihubungi*, layanan itu belum dipasang. Lihat [bagian 17](#17-konfigurasi-teknis).

---

## 7. Mode "Lihat sebagai" (khusus owner)

Owner dapat berpindah ke tampilan peran lain **tanpa login ke akun peran tersebut**. Berguna untuk memeriksa apa yang dilihat sales atau gudang, atau memastikan hak akses sudah tepat.

**Cara memakai**

1. Di bagian atas layar ada pilihan **Lihat sebagai** (default **Owner (saya)**).

   ![Pilihan Lihat sebagai](img/20-penukar-peran.png)

2. Pilih **Admin**, **Keuangan**, **Gudang**, atau **Sales**.
3. Aplikasi memuat ulang. Muncul **pita kuning** di atas layar: *Mode lihat sebagai … Akun Anda tetap Owner.* Menu dan data kini mengikuti peran yang dipilih.
4. Untuk kembali, pilih **Owner (saya)** atau tekan **Kembali ke Owner** di pita kuning.

| Lihat sebagai Sales | Lihat sebagai Gudang |
|---|---|
| ![](img/21-lihat-sebagai-sales.png) | ![](img/21-lihat-sebagai-gudang.png) |
| **Lihat sebagai Keuangan** | **Lihat sebagai Admin** |
| ![](img/21-lihat-sebagai-keuangan.png) | ![](img/21-lihat-sebagai-admin.png) |

Menu Penjualan saat melihat sebagai Sales:

![Penjualan sebagai Sales](img/21-lihat-sebagai-sales-penjualan.png)

**Hal yang perlu diketahui**

- Hak akses benar-benar dibatasi di **database**, bukan hanya menyembunyikan menu. Jadi yang tampil sama dengan yang dilihat pemilik peran itu.
- Anda hanya bisa **menurunkan** hak. Tidak ada cara naik ke peran lebih tinggi, dan hanya akun **owner asli yang aktif** yang bisa memakai fitur ini.
- Peran **Sales** hanya melihat order dan pelanggan yang ditugaskan ke akunnya. Karena order/pelanggan di sistem ditugaskan ke sales tertentu, saat owner "melihat sebagai Sales" daftarnya bisa kosong atau lebih sedikit. Itu perilaku yang benar untuk menguji hak akses.
- Tindakan yang Anda lakukan di mode ini tetap tercatat atas nama akun owner Anda.
- Mode ini otomatis berakhir setelah 12 jam atau saat keluar.
- Syarat teknis: migrasi `0010_tampilan_peran.sql` harus sudah dijalankan di Supabase (lihat [bagian 17](#17-konfigurasi-teknis)).

---

## 8. Data utama

### 8.1 Gudang dan lokasi

Menu: **Gudang** (owner, admin). Satu gudang berisi beberapa lokasi (zona atau rak). Stok disimpan per lokasi.

![Gudang dan lokasi](img/13-gudang.png)

- **Nama gudang**, **Alamat**; lalu tambahkan **Lokasi** dengan **Kode** (misalnya `FRZ-A`), **Nama lokasi**, dan **Tipe**:
  - **Normal**: stok bisa dijual.
  - **Karantina (tidak dijual)**: tempat barang bermasalah. Stok di sini tidak ikut dipakai saat picking. Siapkan minimal satu lokasi karantina.
- Gudang atau lokasi yang tidak dipakai lagi dapat di-**Nonaktif**-kan tanpa menghapus riwayat.

### 8.2 Kategori produk

Menu: **Produk → Kategori**. Kelompokkan produk (Nugget, Sosis, Bakso, Ayam, Daging Sapi, Seafood, Dimsum, Kentang dan Sayur Beku, dan lainnya). Tambah kategori baru, ubah **Nama**, atau hapus centang **Aktif** lalu **Simpan** untuk menonaktifkannya.

![Kategori](img/09-kategori.png)

### 8.3 Produk

Menu: **Produk**. Daftar produk dengan pencarian, kategori, satuan harga, dan HPP (HPP hanya tampil untuk owner, admin, keuangan).

![Daftar produk](img/09-produk.png)

**Menambah produk** (owner, admin): tombol **Produk baru**.

![Formulir produk baru](img/09-produk-baru.png)

| Kolom | Penjelasan |
|---|---|
| **SKU** | Kode unik produk |
| **Nama produk**, **Kategori** | Nama tampil di order, faktur, dan stok |
| **Jenis pelacakan** | **Berat tetap (per pack)**: dijual per pack dengan isi tetap. **Berat variabel (per karton)** (*catch weight*): satu karton ditimbang satu per satu karena beratnya berbeda-beda, harga dihitung per kg |
| **Satuan harga** | Satuan penagihan (pack atau kg) |
| **Isi per karton (pack)** | Untuk konversi karton ke pack |
| **Stok minimum** | Di bawah angka ini muncul peringatan **Di bawah minimum** |
| **Umur simpan (hari)** | Panduan masa simpan |
| **Izin edar BPOM**, **Nomor halal** | Opsional, untuk dokumentasi |
| **Produk aktif** | Matikan agar produk tidak muncul di order baru |

Tekan **Simpan produk**.

**Detail produk** menampilkan satuan konversi, harga di setiap daftar harga, HPP, dan batch.

| Berat tetap | Berat variabel |
|---|---|
| ![](img/09-produk-detail.png) | ![](img/09-produk-detail-catch.png) |

### 8.4 Impor produk dari CSV

Menu: **Produk → Impor**. Untuk memasukkan banyak produk sekaligus.

![Impor produk](img/09-produk-impor.png)

1. Unduh templat CSV dari halaman tersebut.
2. Isi di Excel/Google Sheets, simpan sebagai CSV.
3. Unggah, periksa pratinjau, perbaiki baris yang ditandai salah, lalu konfirmasi.

### 8.5 Pelanggan

Menu: **Pelanggan**.

![Daftar pelanggan](img/10-pelanggan.png)

**Pelanggan baru** (**Pelanggan → Pelanggan baru**):

![Formulir pelanggan](img/10-pelanggan-baru.png)

| Kolom | Penjelasan |
|---|---|
| **Nama pelanggan**, **Tipe** | Toko, agen, reseller, restoran, kafe, dan sebagainya |
| **Daftar harga** | Daftar harga yang dipakai otomatis saat order |
| **Sales penanggung jawab** | Sales yang berhak melihat dan membuat order pelanggan ini |
| **Limit kredit (Rp)** | Batas total piutang. Order yang melewatinya menunggu persetujuan owner |
| **Tempo (hari)** | Lama jatuh tempo faktur |
| **Nomor WhatsApp** | Format `62812…`. Dipakai untuk pengingat |
| **Boleh dikirimi pengingat pembayaran lewat WhatsApp** | Persetujuan pelanggan |
| **Alamat**, **Telepon** | Tercetak di faktur dan surat jalan |
| **Pelanggan aktif** | Matikan untuk menghentikan order baru |

**Detail pelanggan** memuat ringkasan kredit dan **harga khusus per pelanggan** (menimpa daftar harga untuk produk tertentu).

![Detail pelanggan](img/10-pelanggan-detail.png)

**Impor pelanggan dari CSV:** **Pelanggan → Impor**, caranya sama dengan impor produk.

![Impor pelanggan](img/10-pelanggan-impor.png)

### 8.6 Pemasok

Menu: **Pemasok** (kecuali sales). Isi **Nama pemasok**, **Nama kontak**, **Telepon**, **Alamat**; tombol **Nonaktif** untuk pemasok yang tidak dipakai.

![Pemasok](img/11-pemasok.png)

### 8.7 Daftar harga

Menu: **Daftar harga** (owner, admin, keuangan). Contoh: **Eceran**, **Agen**, **Grosir**. Tiap daftar memuat harga per produk.

![Daftar harga](img/12-daftar-harga.png)

Buka satu daftar untuk mengisi atau mengubah harga tiap produk:

![Isi daftar harga](img/12-daftar-harga-detail.png)

**Urutan penentuan harga saat order:** harga khusus pelanggan → harga di daftar harga pelanggan → bila tidak ada, harga harus diisi manual.

---

## 9. Pembelian dan penerimaan barang

Menu: **Pembelian** (owner, admin, keuangan, gudang). Dua tab: **Pesanan (PO)** dan **Penerimaan**.

![Daftar PO](img/08-pembelian-po.png)

### 9.0 Cara tercepat: restok berulang

Untuk restok rutin, alurnya dibuat supaya kamu hanya mengecek dan menekan tombol:

1. **Saran restok.** Di **Beranda** (owner/admin) dan di atas **Pembelian → Pesanan (PO)** muncul **Perlu restok**: produk di bawah stok minimum, dikelompokkan per pemasok langganan (dari PO atau penerimaan terakhir). Jumlah mengikuti pesanan terakhir, minimal cukup mencapai dua kali stok minimum. Produk yang masih punya PO terbuka tidak disarankan lagi. Tekan **Buat PO draft** (pilih pemasok dulu bila produk belum pernah dibeli).

   ![Saran restok](img/35-saran-restok.png)

2. **Pesan lagi.** Di PO mana pun yang sudah dipesan ada tombol **Pesan lagi (salin PO ini)**: membuat PO draft baru dengan pemasok, barang, jumlah, dan harga yang sama.
3. **Kirim ke pemasok.** Setelah PO berstatus *Dipesan*, kartu **Kirim ke pemasok** muncul:
   - **Bagikan dokumen PO**: di HP membuka menu bagikan dengan file **PDF permintaan barang** terlampir (pilih WhatsApp atau aplikasi lain).
   - **Unduh PDF**: dokumen berisi kop usaha, nomor PO, tujuan pemasok, daftar barang, jumlah, tenggat kirim, dan harga bila diisi.
   - **Buka WhatsApp dengan teks ini**: pesan singkat siap kirim (boleh diubah). Tautan WhatsApp tidak bisa melampirkan file, jadi untuk PDF pakai tombol Bagikan atau lampirkan manual.

   Aplikasi tidak mengirim otomatis; kamu yang menekan kirim. Nomor telepon pemasok (menu Pemasok) dipakai untuk tombol WhatsApp.

   ![Kirim PO ke pemasok](img/35-po-kirim-pemasok.png)

4. **Terima barang dengan isian otomatis.** Dari PO tekan **Terima barang dari PO ini**. Formulir terisi sendiri:
   - **Kedaluwarsa** = tanggal terima + **umur simpan** produk (isi umur simpan di data produk).
   - **Nomor batch** = `SKU-YYMMDD` (ganti bila pemasok mencantumkan nomor batch sendiri).
   - **Lokasi simpan** = lokasi terakhir yang dipakai produk itu.
   - **Harga beli** = harga di PO, atau harga penerimaan terakhir (owner/admin).
   - **Suhu**: satu isian untuk semua barang.
   - Barang berat tetap tampil **ringkas** satu baris; tekan **Ubah** hanya bila ada yang berbeda. Produk berat variabel tetap terbuka karena beratnya perlu diisi; berat bisa ditempel sekaligus dipisah spasi.

   ![Terima barang cepat](img/35-terima-cepat.png)

5. Tekan **Simpan dan konfirmasi** untuk langsung menambah stok, atau **Simpan sebagai draft** bila masih ada yang perlu dilengkapi. Bila harga beli belum lengkap, konfirmasi ditolak dan draft tetap tersimpan.

Bagian berikut menjelaskan tiap langkah secara rinci.

### 9.1 Pesanan pembelian (PO), opsional

1. **Pembelian → Pesanan (PO)** lalu tombol **PO baru** (owner, admin).
2. Pilih **Pemasok**, **Tanggal PO**, **Perkiraan tiba**, tambahkan baris **Barang yang dipesan** (produk dan jumlah). Tekan **Simpan PO** (status *Draft*).

   ![PO baru](img/08-po-baru.png)

3. Buka PO lalu tekan **Pesan ke pemasok** untuk mengubah status menjadi *Dipesan*. Owner/admin dapat mengisi harga beli tiap barang di sini. Dari PO yang dipesan tekan **Terima barang dari PO ini** untuk mulai penerimaan. PO yang salah dapat dibatalkan dengan **Batalkan PO**. Status PO: *Draft*, *Dipesan*, *Diterima sebagian*, *Selesai*, *Batal*.

   ![Detail PO](img/08-po-detail.png)

### 9.2 Menerima barang

1. **Pembelian → Penerimaan**, tekan **Terima barang** (tidak tersedia bagi keuangan; atau dari PO: **Terima barang dari PO ini**, sisa jumlah terisi otomatis).

   ![Daftar penerimaan](img/08-pembelian-terima.png)

2. Isi data penerimaan:

   ![Form penerimaan](img/08-terima-baru.png)

   - **Pemasok**, **No. surat jalan pemasok**, **Tanggal terima**, **Ongkos angkut (Rp)**.
   - Per barang: **Produk**, **Nomor batch**, **Tanggal produksi**, **Tanggal kedaluwarsa**, **Suhu saat terima (°C)**, **Kondisi kemasan** (*Baik* atau *Rusak*), **Lokasi simpan**, jumlah diterima/ditolak, **Catatan barang**.
   - Produk berat variabel: isi **berat tiap karton** hasil timbangan.
   - **Kondisi kemasan** *Rusak* mencatat barang rusak (tampil di detail penerimaan sebagai *Kemasan rusak*).
   - Bila suhu lebih panas dari **suhu maksimal saat terima** di Pengaturan, aplikasi memperingatkan.
3. Tekan **Simpan sebagai draft**. Draft bisa diubah.
4. Buka draft. **Owner atau admin** mengisi **harga beli** tiap barang (dan ongkos angkut), lalu menyimpannya; gudang melihat pesan bahwa harga diisi admin atau owner. Setelah semua harga terisi, tekan **Konfirmasi penerimaan** (owner, admin, gudang). Setelah dikonfirmasi: stok batch bertambah, HPP rata-rata dihitung, dan dokumen **tidak bisa diubah**. Untuk membatalkan penerimaan terkonfirmasi tersedia **Batalkan** (owner/admin, dengan alasan). Status penerimaan: *Draft*, *Terkonfirmasi*, *Batal*.

   ![Penerimaan terkonfirmasi](img/08-terima-detail.png)

---

## 10. Stok per batch

Menu: **Stok** (semua peran).

![Daftar stok](img/07-stok.png)

- Cari berdasarkan nama atau SKU, atau pilih filter **Semua produk**, **Ada stok**, **Di bawah minimum**, atau **Perlu segera dijual**, lalu tekan **Terapkan**.
- Label peringatan: **Di bawah minimum** (kuning) dan **N batch hampir kedaluwarsa** (merah). Batas hari diatur di Pengaturan.

![Filter stok](img/07-stok-filter.png)

**Detail stok produk** (klik produk): rincian **Per batch dan lokasi** (tanggal kedaluwarsa, sisa hari, lokasi) dan **Riwayat mutasi** 40 terakhir (terima, jual, buang, pindah, selisih).

![Detail stok](img/07-stok-detail.png)

Produk berat variabel menampilkan karton dan berat tiap karton:

![Detail stok berat variabel](img/07-stok-detail-catch.png)

**Koreksi stok** (owner, admin, gudang): buka **Hitung fisik, buang, atau pindah** pada baris batch. Pilih salah satu dari dua tindakan di **Tindakan stok**:

- **Hitung fisik / buang**: pilih **Tindakan**: **Hitung fisik (opname)** (isi jumlah sebenarnya, selisih dicatat sebagai mutasi) atau **Buang (kedaluwarsa atau rusak)** (dicatat sebagai kerugian di laporan). **Alasan (wajib)** harus diisi agar bisa ditelusuri, lalu simpan (*Koreksi tersimpan*).
- **Pindah lokasi**: pilih **Pindah ke lokasi** tujuan (misalnya karantina), isi **Catatan (opsional)**, lalu **Pindahkan** (*Stok dipindahkan*).

---

## 11. Penjualan

Menu: **Penjualan**. Tab **Order** (semua peran) dan **Faktur** (semua peran kecuali gudang).

![Daftar order](img/03-penjualan-order.png)

![Daftar faktur](img/03-penjualan-faktur.png)

### 11.1 Status order

| Status | Arti | Langkah berikutnya |
|---|---|---|
| **Draft** | Order belum dikirim ke alur persetujuan | Bisa dibatalkan (owner/admin) |
| **Menunggu persetujuan** | Melewati limit kredit | Owner atau admin menekan **Setujui order** atau **Batalkan order** |
| **Siap di-picking** | Disetujui, menunggu gudang | Gudang menekan **Siapkan barang (picking)** |
| **Sudah di-picking** | Barang diambil, surat jalan terbit | Admin/keuangan menerbitkan faktur |
| **Selesai** | Faktur terbit | Tagih lewat Piutang |
| **Batal** | Dibatalkan dengan alasan | – |

### 11.2 Membuat order

1. Tekan **Order baru** (kanan atas, atau tombol bulat oranye **+** di HP). Tombol ini hanya ada untuk owner, admin, dan sales.
2. Pilih **Pelanggan**; harga mengikuti daftar harga pelanggan.
3. Isi **Tanggal order** dan **Catatan**, lalu **Tambah barang**: pilih **Produk**, isi **Jumlah (pack)**. Untuk produk berat variabel isi **Jumlah (karton)** dan **Perkiraan berat (kg)**.

   ![Order baru terisi](img/04-order-baru-terisi.png)

4. Tekan **Kirim order**. Aplikasi memeriksa limit kredit: bila total piutang ditambah order melewati limit, order masuk **Menunggu persetujuan** beserta peringatan. Bila tidak, order langsung **Siap di-picking**.

   ![Order menunggu persetujuan](img/04-order-detail-menunggu.png)

Order baru di HP:

![Order baru di HP](img/30-hp-order-baru.png)

Order berstatus **Draft** hanya dapat dibatalkan (isi **Alasan membatalkan order**):

![Order draft](img/04-order-detail-draft.png)

### 11.3 Menyetujui order (owner atau admin)

Buka order berstatus *Menunggu persetujuan*, baca peringatan kredit, lalu **Setujui order**. Untuk menolak, isi **Alasan membatalkan order** lalu **Batalkan order**. Setelah disetujui statusnya menjadi *Siap di-picking*.

![Siap di-picking](img/04-order-detail-siap-picking.png)

### 11.4 Picking dan surat jalan (gudang)

Dari order siap di-picking tekan **Siapkan barang (picking)** (owner, admin, gudang).

![Picking](img/04-picking.png)

- Aplikasi mengusulkan batch menurut **FEFO** (kedaluwarsa paling dekat lebih dulu).
- Ubah **Jumlah** bila ingin mengambil dari batch lain. **Alasan ganti batch (bila tidak FEFO)** wajib diisi agar tercatat.
- Produk berat variabel: tampil daftar karton tersedia; **timbang dan ubah berat** tiap karton bila berbeda dari usulan.
- Tekan **Konfirmasi picking dan buat surat jalan**. Stok berkurang dan **surat jalan** (PDF) terbit dengan nomor `SJ/…`.

### 11.5 Menerbitkan faktur

Dari order *Sudah di-picking*, tekan **Terbitkan faktur** (owner atau admin). Bila surat jalan salah dan faktur belum terbit, owner/admin dapat membatalkan surat jalan dari halaman order. Faktur mengambil harga, jumlah (atau berat timbang), tempo pelanggan, serta PPN bila usaha PKP. Order berubah menjadi *Selesai*.

![Detail faktur](img/05-faktur-detail.png)

Dari halaman faktur: **Unduh PDF** (dicetak atau dikirim), **Buat retur** (owner/admin), formulir pembatalan faktur (owner/admin, dengan alasan), serta status **Terbit**, **Lunas**, atau **Batal**, **Jatuh tempo**, dan sisa tagihan. Surat jalan PDF tersedia lewat tautan **PDF** pada order. Gudang tidak dapat membuka faktur.

![Order selesai](img/04-order-detail-selesai.png)

---

## 12. Retur penjualan

Dari faktur: **Buat retur** (**Retur dan credit note**).

![Retur](img/05-faktur-retur.png)

1. Pilih **Alasan retur**: *Rusak*, *Mencair*, *Salah kirim*, atau *Kedaluwarsa*; isi **Catatan** bila perlu.
2. Pada **Barang yang diretur** isi **Jumlah** (atau **Berat (kg)** untuk berat variabel; tidak boleh melebihi yang terjual dikurangi retur sebelumnya) dan pilih **Nasib barang**: *Kembali ke stok*, *Karantina*, atau *Dibuang*.
3. Tekan **Buat retur dan credit note**. Terbit nomor credit note (`CN/…`) dan penjualan bersih di laporan otomatis dikurangi retur. Retur salah dapat dibatalkan owner/admin dari halaman faktur.

Retur hanya dibuat oleh owner atau admin.

---

## 13. Piutang, pembayaran, dan pengingat WhatsApp

Menu: **Piutang** (owner, admin, keuangan, sales).

![Daftar piutang](img/06-piutang.png)

Daftar menunjukkan total sisa tagihan per pelanggan beserta umurnya (belum jatuh tempo, 0–14, 15–30, lebih dari 30 hari). Sales hanya melihat pelanggannya.

### 13.1 Rincian per pelanggan

![Piutang pelanggan](img/06-piutang-pelanggan.png)

Memuat total sisa tagihan, limit kredit, tempo, saldo lebih bayar, **Faktur terbuka**, **Kirim pengingat WhatsApp**, dan **Riwayat pembayaran**.

### 13.2 Mencatat pembayaran

1. Buka pelanggan lalu **Catat pembayaran**.
2. Isi **Tanggal bayar**, **Metode** (Transfer, Tunai, dan lainnya), **Jumlah diterima (Rp)**, dan **Catatan**.
3. Pembayaran dialokasikan otomatis ke faktur **tertua lebih dulu**; kolom **Dibayar (Rp)** per faktur bisa diubah manual.
4. Tekan **Simpan pembayaran**. Faktur yang terlunasi berstatus **Lunas**. Kelebihan bayar menjadi **Saldo lebih bayar** yang bisa dialokasikan ke faktur berikutnya (bagian **Alokasikan saldo lebih bayar**: pilih **Dari pembayaran**, **Ke faktur**, **Jumlah (Rp)**, lalu **Alokasikan**).
5. Unduh **Kuitansi** PDF dari riwayat pembayaran.

![Form pembayaran](img/06-bayar-form.png)

Salah catat? Gunakan **Batalkan pembayaran…** dengan **Alasan membatalkan pembayaran**; alokasi ikut dibatalkan. Hanya owner, admin, dan keuangan yang boleh mencatat atau membatalkan; sales hanya melihat.

### 13.3 Pengingat WhatsApp

Aplikasi **tidak mengirim otomatis**. Ia membuka WhatsApp dengan pesan yang sudah terisi, lalu Anda yang menekan kirim.

1. Di rincian piutang pelanggan, pilih **Templat pesan** (misalnya *Kurang bayar (disarankan)*).
2. Periksa dan ubah **Pratinjau pesan** bila perlu.
3. Tekan **Buka WhatsApp**, kirim pesan di WhatsApp.
4. Kembali ke aplikasi, tekan **Sudah saya kirim** agar tercatat.

Syaratnya: pelanggan punya nomor WhatsApp dan dicentang boleh dikirimi pengingat. Isi templat diubah di **Pengaturan → Templat pesan**.

Tampilan piutang di tablet:

![Piutang di tablet](img/32-tablet-keuangan-piutang.png)

---

## 14. Biaya operasional

Menu: **Biaya** (owner, admin, keuangan).

![Biaya](img/14-biaya.png)

**Catat biaya:** pilih **Kategori** (BBM, Listrik freezer, Gaji, Perawatan, atau tambah **Kategori baru**), **Tanggal**, **Jumlah (Rp)**, **Catatan**, dan opsional **Foto atau PDF bukti** (maks. 5 MB). Tekan **Simpan biaya**.

- Pilih **Bulan** lalu **Tampilkan** untuk melihat bulan lain; total biaya bulan tertera.
- **Lihat bukti** membuka foto atau PDF.
- Biaya salah dibatalkan lewat **Batalkan** dengan alasan (tidak dihapus agar riwayat utuh).

---

## 15. Laporan

Menu: **Laporan** (owner, admin, keuangan). Pilih rentang **Dari** dan **Sampai**, tekan **Terapkan**, dan tekan **Ekspor CSV** untuk membuka di Excel.

![Laporan](img/15-laporan.png)

| Tab | Isi |
|---|---|
| **Laba rugi bulanan** | Penjualan bersih (faktur dikurangi retur, sebelum PPN), HPP, laba kotor, biaya operasional, kerugian kedaluwarsa dan susut, laba bersih |
| **Laba per produk** | Margin tiap produk |
| **Laba per pelanggan** | Kontribusi laba tiap pelanggan |
| **Aging piutang** | Piutang per pelanggan menurut umur |
| **Nilai stok** | Nilai persediaan berdasarkan HPP |
| **Batch hampir kedaluwarsa** | Batch yang perlu segera dijual |
| **Rekap PPh final** | Dasar perhitungan PPh final (bila diatur) |

![Aging piutang](img/15-laporan-piutang.png)

---

## 16. Memasang aplikasi (PWA)

Aplikasi bisa dipasang agar tampil layaknya aplikasi (ikon sendiri, layar penuh).

- **Android (Chrome):** menu titik tiga → **Instal aplikasi** atau **Tambahkan ke layar utama**.
- **Komputer (Chrome/Edge):** klik ikon instal di bilah alamat.
- **iPhone/iPad (Safari):** tombol **Bagikan** → **Tambahkan ke Layar Utama**.

**Ajakan pasang di Beranda owner.** Saat owner membuka Beranda di browser (belum terpasang), muncul kartu **Pasang aplikasi di … Anda**. Aplikasi mengenali perangkat: iPhone/iPad, Android, atau komputer. Tombol **Lihat caranya** menampilkan langkah yang sesuai; di Android/Chrome yang mendukung, ada juga tombol **Pasang sekarang** sekali ketuk. Kartu hilang sendiri setelah aplikasi terpasang, atau tutup dengan tombol X.

| iPhone/iPad | Android |
|---|---|
| ![](img/34-ajakan-pasang-ios.png) | ![](img/34-ajakan-pasang-android.png) |

Bila tidak ada sambungan internet, aplikasi menampilkan halaman **offline**. Transaksi tetap membutuhkan internet karena data disimpan di server.

---

## 17. Konfigurasi teknis

Bagian ini untuk owner/pengelola teknis.

### 17.1 Variabel lingkungan

| Variabel | Keterangan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Kunci publik (anon) |
| `NEXT_PUBLIC_APP_URL` | Alamat aplikasi, misalnya `https://apps-frozen.vercel.app` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Rahasia.** Hanya dipakai oleh server/Edge Function, jangan diberi awalan `NEXT_PUBLIC_` |

### 17.2 Supabase

1. **Authentication → Providers/Settings:** matikan **Allow new users to sign up**, sandi minimal 10 karakter, isi **Site URL** dengan alamat aplikasi.
2. Jalankan seluruh berkas di `supabase/migrations` berurutan (0001 … 0010). **Migrasi 0010 (`0010_tampilan_peran.sql`) wajib dijalankan** agar fitur "Lihat sebagai" dibatasi di database. Tanpa 0010 aplikasi tetap jalan, tetapi data yang tampil tetap mengikuti peran asli owner.
3. Pasang Edge Function **`admin-users`** (`supabase/functions/admin-users`): fungsi inilah yang membuat akun, menonaktifkan, dan mengatur ulang sandi. Fungsi memakai kunci service role bawaan Supabase sehingga tidak pernah ada di aplikasi web. Contoh dengan Supabase CLI: `supabase functions deploy admin-users`.
4. Buat akun **owner pertama** lewat Supabase (Authentication → Users → Add user), lalu tambahkan barisnya di tabel `profiles` dengan `peran = 'owner'` (lihat `HANDOVER.md`). Akun berikutnya dibuat dari aplikasi.
5. Cadangkan database secara berkala (Supabase Free tidak menyediakan backup harian otomatis).

### 17.3 Vercel

- Hubungkan repositori GitHub. **Production Branch** diatur ke cabang yang dipakai (saat ini `claude/upbeat-sagan-spm9o1`).
- Isi variabel lingkungan di **Settings → Environment Variables**.
- Setiap *push* ke cabang produksi memicu *deploy* otomatis.

### 17.4 Perintah pengembang

| Perintah | Fungsi |
|---|---|
| `pnpm install` | Pasang dependensi |
| `pnpm dev -- --webpack` / `npx next dev --webpack` | Jalankan lokal |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Pemeriksaan kode dan uji unit |
| `pnpm build` | Build produksi |
| `scripts/db-local.sh` | Uji skema + RLS di Postgres lokal |

---

## 18. Tanya jawab dan pemecahan masalah

**Saya lupa kata sandi.** Minta owner membuka **Pengguna → Atur ulang sandi** untuk akun Anda. Owner yang lupa sandi memakai fitur pemulihan di Supabase.

**Tombol "Buat pengguna" gagal.** Pastikan Edge Function `admin-users` sudah dipasang dan Anda login sebagai owner. Email tidak boleh sudah terdaftar.

**Menu tertentu tidak muncul.** Peran Anda memang tidak memiliki akses (lihat tabel di bagian 3). Hubungi owner bila perlu diubah.

**Order saya menunggu persetujuan.** Total piutang pelanggan ditambah order melewati limit kredit. Minta owner menyetujui, atau naikkan limit pelanggan, atau catat pembayaran lebih dulu.

**Picking tidak mengusulkan batch.** Stok produk di lokasi *Normal* kosong, atau sisa stok ada di karantina. Cek **Stok** dan terima barang bila perlu.

**Selisih stok.** Gunakan **Hitung fisik** pada detail stok. Selisih tercatat sebagai mutasi dan tampil di laporan.

**Ingin membatalkan faktur/pembayaran/biaya.** Gunakan fitur pembatalan dengan alasan, bukan menghapus. Riwayat tetap tersimpan untuk audit.

**Saat "Lihat sebagai Sales" daftarnya kosong.** Sales hanya melihat data miliknya. Owner tidak memiliki order atas namanya sendiri, jadi kosong adalah hal wajar.

**Layar HP terasa kecil.** Pakai **Menu** di navigasi bawah untuk menu tambahan.

---

*Dokumen ini dibuat dari aplikasi versi tema Colony Glass (hijau hutan, oranye, panel kaca). Bila Anda menemukan perbedaan dengan tampilan terbaru, perbarui bagian terkait atau laporkan.*

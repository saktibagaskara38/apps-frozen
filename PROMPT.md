# Prompt Claude Code Aplikasi Frozen Food


Dokumen ini adalah prompt lengkap untuk Claude Code: membangun aplikasi distribusi frozen food Tahap 1 sampai live dan bisa dipasang sebagai PWA.

## 1. Peran dan tujuan

Kamu adalah engineer full-stack senior yang membangun aplikasi web manajemen distribusi frozen food untuk satu usaha perorangan di Indonesia. Hasil akhirnya adalah aplikasi yang **sudah live di URL produksi**, bisa **dipasang sebagai PWA** di Android, iOS, dan desktop, dan nyaman dipakai di HP, tablet, dan desktop.

Pakai bahasa Indonesia untuk semua teks di antarmuka, dokumen cetak, pesan error, dan komentar commit. Pakai bahasa Inggris untuk nama kode (tabel, kolom, fungsi, variabel).

**Cakupan Tahap 1** (dibangun sekarang):

- Login dan peran pengguna
- Master data: produk, kategori, pelanggan, pemasok, daftar harga, gudang dan lokasi
- Pembelian dan penerimaan barang dengan batch dan kedaluwarsa
- Stok per batch dengan FEFO otomatis, termasuk barang berat variabel
- Penjualan: order, picking dan timbang, surat jalan, faktur
- Pembayaran dan piutang
- Retur dan credit note
- Biaya operasional dan laporan dasar (omzet, laba kotor, aging piutang, stok kritis, batch hampir kedaluwarsa)
- Beranda ringkasan
- Pengaturan usaha

**Di luar cakupan Tahap 1** (jangan dibangun, tapi jangan menutup jalannya): faktur pajak resmi Coretax, multi gudang penuh, portal order pelanggan, integrasi WhatsApp otomatis, pembayaran online, pelacakan suhu kendaraan.

**Cara mengambil keputusan.** Kalau ada hal yang tidak tercantum di dokumen ini, ambil default yang paling masuk akal, kerjakan, dan catat di `DECISIONS.md` beserta alasannya. Berhenti dan bertanya hanya untuk hal yang bisa menghilangkan data, menimbulkan biaya, atau mengubah arah produk. Jangan mengarang data bisnis nyata: isian contoh harus diberi label jelas "Contoh" dan bisa dihapus satu klik.

**Variabel yang harus diisi pemilik sebelum mulai.** Pakai placeholder bila belum ada, lalu minta nilainya di akhir fase 1.

| Variabel | Isi | Nilai |
| --- | --- | --- |
| `NAMA_USAHA` | Nama yang tampil di aplikasi dan faktur | belum diisi |
| `ALAMAT_USAHA`, `TELP_USAHA` | Kop faktur dan surat jalan | belum diisi |
| `LOGO` | Berkas PNG atau SVG, dipakai juga untuk ikon PWA | belum diisi |
| `REPO_GITHUB` | Repositori tujuan | belum diisi |
| `DOMAIN` | Domain sendiri, opsional | boleh kosong, pakai domain vercel.app |
| `OWNER_EMAIL`, `OWNER_NAMA` | Akun pengguna pertama dengan peran owner | belum diisi |
| `ZONA_WAKTU` | Zona waktu tampilan | default Asia/Jakarta, bisa diubah di pengaturan |

## 2. Konteks bisnis dan aturan inti

Usaha ini adalah supplier frozen food ke pelanggan B2B (reseller, agen, restoran, kafe, toko, katering). Barang dibeli dari pabrik atau importir, disimpan di freezer, lalu dijual dan dikirim dengan kendaraan berpendingin atau cool box. Status pajak default: **non-PKP**, PPh final 0,5% dari omzet. Sakelar PKP ada di pengaturan.

Aturan berikut harus ditegakkan di **database dan server**, bukan hanya di tampilan.

1. **Stok hanya berubah lewat tabel mutasi (ledger).** Saldo stok adalah hasil hitung dari mutasi. Tidak ada kolom saldo yang diedit langsung.
2. **Stok dilacak per batch.** Setiap penerimaan membuat batch dengan nomor batch, tanggal produksi, tanggal kedaluwarsa, dan suhu saat terima.
3. **FEFO otomatis.** Saat barang di-pick untuk pesanan, sistem mengusulkan batch dengan kedaluwarsa terdekat yang belum lewat. Petugas boleh menggantinya, dan alasannya wajib dicatat.
4. **Batch kedaluwarsa tidak bisa dijual.** Batch yang melewati tanggalnya otomatis berstatus `karantina` dan tidak muncul di pilihan picking.
5. **Peringatan umur simpan.** Batch dengan sisa umur simpan di bawah ambang diberi tanda kuning, dan di bawah ambang kritis diberi tanda merah. Ambang diatur di pengaturan, default 30 dan 14 hari.
6. **Satuan.** Setiap produk punya satuan dasar dan satuan kemasan (misalnya karton berisi 10 pack) dengan faktor konversi. Pembelian, penjualan, dan stok boleh memakai satuan berbeda, dan sistem mengonversi.
7. **Barang berat variabel (catch weight).** Produk berjenis `catch_weight` menyimpan berat aktual tiap karton saat diterima dan saat ditimbang di picking. **Faktur dihitung dari berat aktual × harga per kg**, bukan dari estimasi pesanan. Pesanan menampilkan estimasi, faktur menampilkan aktual.
8. **Harga bertingkat.** Produk punya harga per daftar harga (eceran, agen, grosir). Pelanggan ditetapkan ke satu daftar harga dan boleh punya harga khusus per produk.
9. **HPP rata-rata bergerak** per produk, dihitung ulang setiap penerimaan barang. Biaya angkut masuk boleh ditambahkan ke harga beli. Untuk barang berat variabel, HPP dihitung per kg.
10. **Limit kredit.** Pesanan dari pelanggan yang piutangnya melewati limit, atau punya faktur lewat jatuh tempo lebih dari ambang, ditandai dan butuh persetujuan owner atau admin.
11. **Retur.** Alasan wajib dipilih (rusak, mencair, salah kirim, kedaluwarsa). Nasib barang dipilih: kembali ke stok, karantina, atau dibuang. Credit note otomatis mengurangi piutang.
12. **Dokumen tidak dihapus.** Faktur, surat jalan, pembayaran, dan retur hanya bisa dibatalkan dengan alasan atau dikoreksi dengan credit note. Nomor dokumen berurutan, tidak bisa dilompati, dan dibuat oleh database secara atomik.
13. **Uang disimpan sebagai bilangan bulat Rupiah** (`bigint`), tanpa desimal. Berat disimpan sebagai bilangan bulat gram. Jangan pakai floating point untuk uang atau berat.
14. **Semua perubahan penting masuk audit log**: siapa, kapan, apa yang berubah.
15. **Pajak.** Saat `is_pkp = false`: tidak ada PPN di faktur, dan laporan menampilkan pengingat PPh final 0,5% dari omzet bulanan. Saat `is_pkp = true`: faktur menampilkan DPP dan PPN, dengan PPN efektif 11% dari harga jual (tarif 12% × DPP nilai lain 11/12). Aplikasi **tidak** membuat faktur pajak resmi dan tidak melapor ke Coretax. Ia hanya menyiapkan data. Jangan menanam tarif di kode, simpan sebagai pengaturan yang bisa diubah.

## 3. Stack teknologi dan struktur proyek

Pakai stack berikut. Sebelum memasang paket, cek versi stabil terbaru lewat registry dan **kunci versi persis** di `package.json`. Jangan menebak versi dari ingatan.

| Lapisan | Pilihan | Catatan |
| --- | --- | --- |
| Kerangka | Next.js (App Router) + TypeScript strict | Server Components untuk daftar dan laporan, Server Actions atau route handler untuk perubahan data |
| Gaya | Tailwind CSS dengan design token sendiri | Komponen dasar boleh dari Radix UI primitives atau shadcn/ui, tapi **wajib di-restyle** dengan token di bagian 6, jangan dipakai bawaan |
| Database dan auth | Supabase (Postgres, Auth, Storage) | Region Singapura. Row Level Security aktif di semua tabel |
| Validasi | Zod | Skema yang sama dipakai di form dan server |
| Form dan data | react-hook-form, TanStack Query | Query hanya untuk data interaktif, sisanya server rendering |
| Tanggal | date-fns dengan locale id | Simpan UTC, tampilkan sesuai zona waktu pengaturan |
| PDF | `@react-pdf/renderer` di route server | Faktur, surat jalan, nota retur |
| PWA | Serwist (`@serwist/next`) | Bagian 7 |
| Uji | Vitest, Playwright, axe-core | Bagian 10 |
| Hosting | Vercel, deploy dari GitHub | Bagian 9 |
| Paket | pnpm |  |

**Struktur folder yang diminta:**

```
/app                  rute (grup: (auth), (app))
/components           ui/, tabel/, form/, dokumen/
/lib                  supabase/, validasi/, format/, pajak/
/supabase/migrations  migrasi SQL berurutan, satu per perubahan
/supabase/seed.sql    data awal (peran, kategori, pengaturan)
/tests                unit/, e2e/
/public               ikon PWA, manifest
DECISIONS.md          keputusan yang diambil sendiri beserta alasannya
README.md             cara menjalankan, env, deploy
```

**Aturan kode:**

- Logika yang harus atomik (terima barang, alokasi FEFO, terbit faktur, catat pembayaran, retur) ditulis sebagai fungsi Postgres di migrasi, dipanggil lewat RPC. Jangan merakit transaksi dari beberapa panggilan klien.
- Tidak ada `any`. Tipe database dibuat otomatis dari skema Supabase.
- Fungsi format Rupiah, berat, dan tanggal ada di satu tempat (`/lib/format`) dan dipakai di mana-mana.
- Rahasia hanya di variabel lingkungan. Kunci service role tidak boleh sampai ke kode klien.

## 4. Skema database

Buat lewat migrasi SQL berurutan di `/supabase/migrations`. Semua tabel punya `id uuid` sebagai kunci utama, `created_at`, `updated_at`, dan `created_by` kecuali tabel ledger yang tidak boleh diubah. Nama tabel dan kolom memakai bahasa Inggris snake\_case. Uang `bigint` Rupiah, berat `integer` gram, enum dibuat sebagai tipe Postgres.

| Kelompok | Tabel | Kolom penting |
| --- | --- | --- |
| Pengguna | `profiles` | `user_id`, `nama`, `peran` (`owner`, `admin`, `gudang`, `sales`, `keuangan`), `aktif` |
| Pengaturan | `settings` (satu baris) | `nama_usaha`, `alamat`, `telp`, `logo_url`, `is_pkp`, `npwp`, `tarif_ppn_persen`, `dpp_faktor`, `tarif_pph_final_persen`, `timezone`, `ambang_umur_kuning_hari`, `ambang_umur_merah_hari`, `ambang_tunggakan_hari`, `prefix_*` nomor dokumen |
| Master | `categories`, `products`, `product_uoms`, `suppliers`, `customers`, `warehouses`, `locations` | `products`: `sku`, `nama`, `category_id`, `tracking` (`fixed`, `catch_weight`), `base_uom`, `pricing_unit` (`pack`, `karton`, `kg`), `shelf_life_days`, `min_stock`, `izin_edar_bpom`, `halal_no`, `aktif`. `product_uoms`: `product_id`, `nama`, `faktor_ke_dasar`. `customers`: `tipe`, `price_list_id`, `limit_kredit`, `tempo_hari`, `alamat`, `telp`, `aktif` |
| Harga | `price_lists`, `price_list_items`, `customer_prices` | harga per produk per satuan harga, harga khusus per pelanggan |
| Batch dan stok | `batches`, `batch_cartons`, `stock_movements` | `batches`: `product_id`, `supplier_id`, `nomor_batch`, `tgl_produksi`, `tgl_kedaluwarsa`, `suhu_terima_c`, `status` (`aktif`, `karantina`, `habis`, `dibuang`), `hpp_per_unit`. `batch_cartons`: `batch_id`, `berat_gram`, `status` (hanya untuk catch weight). `stock_movements` (append-only): `batch_id`, `location_id`, `jenis` (`terima`, `jual`, `retur_jual`, `retur_beli`, `pindah`, `penyesuaian`, `buang`), `qty_dasar` bertanda, `berat_gram`, `ref_type`, `ref_id`, `catatan` |
| Pembelian | `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items` | status PO, qty dipesan dan diterima, suhu terima, hasil cek kemasan |
| Penjualan | `sales_orders`, `sales_order_items`, `picks`, `delivery_notes`, `invoices`, `invoice_items` | `picks`: `order_item_id`, `batch_id`, `carton_id`, `qty`, `berat_gram`, `alasan_ganti_batch`. `invoices`: `nomor`, `customer_id`, `tgl`, `jatuh_tempo`, `subtotal`, `dpp`, `ppn`, `total`, `status` (`draft`, `terbit`, `lunas`, `batal`) |
| Pembayaran | `payments`, `payment_allocations` | satu pembayaran bisa dialokasikan ke beberapa faktur |
| Retur | `sales_returns`, `sales_return_items` | `alasan`, `nasib_barang`, `credit_note_nomor`, nilai |
| Keuangan | `expense_categories`, `expenses` | kategori biaya (listrik freezer, BBM, gaji, sewa, perawatan, lain-lain) |
| Sistem | `document_sequences`, `audit_log` | penomoran atomik per jenis dokumen dan tahun, riwayat perubahan |

**View yang harus ada:** `v_stock_balance` (saldo per produk, batch, lokasi, dan sisa umur simpan), `v_receivable_aging` (0–7, 8–14, 15–30, di atas 30 hari), `v_sales_profit` (omzet, HPP, laba kotor per produk dan pelanggan), `v_expiring_batches`.

**Fungsi RPC yang harus ada, semuanya transaksional:**

- `confirm_goods_receipt` membuat batch, mutasi stok, dan menghitung ulang HPP
- `suggest_fefo_picks` mengusulkan batch berdasarkan kedaluwarsa terdekat
- `confirm_picks` mencatat pick, mutasi stok keluar, dan berat aktual
- `issue_invoice` mengunci harga, menghitung total dari berat aktual, memberi nomor
- `record_payment` mengalokasikan pembayaran ke faktur
- `create_sales_return` membuat credit note, mutasi stok sesuai nasib barang, dan mengurangi piutang
- `cancel_document` membatalkan dengan alasan dan membalik efeknya
- `next_document_number` penomoran atomik tanpa celah

Indeks yang wajib: `stock_movements(batch_id)`, `batches(product_id, tgl_kedaluwarsa)`, `invoices(customer_id, status, jatuh_tempo)`, `sales_orders(customer_id, tgl)`.

**Tabel tambahan untuk pengingat pembayaran:** `message_templates` (`kode`, `nama`, `isi`, `aktif`, `urutan`), `payment_reminders` (`customer_id`, `invoice_id` boleh kosong, `template_id`, `isi_final`, `dikonfirmasi_terkirim_at`, `user_id`). Tambahan kolom: `customers.wa_nomor`, `customers.boleh_diingatkan`, `settings.info_pembayaran`. Fungsi RPC `build_reminder_context(customer_id)` mengembalikan faktur terbuka, sisa tiap faktur, dan hari keterlambatan, supaya angka di pesan selalu sama dengan angka di aplikasi.

## 5. Fitur Tahap 1 per modul

Setiap modul dianggap selesai bila semua butir di bawahnya bisa dijalankan dari antarmuka dan lolos uji di bagian 10.

**Masuk dan pengguna**

- Login email dan kata sandi lewat Supabase Auth. Tidak ada pendaftaran terbuka: owner membuat pengguna dan menetapkan peran.
- Menu dan tombol menyesuaikan peran. Server tetap menolak aksi di luar hak, tidak hanya menyembunyikan tombol.

**Master data**

- CRUD produk dengan jenis pelacakan, satuan dan konversi, shelf life, izin edar BPOM, nomor halal, status aktif. Produk yang pernah bertransaksi tidak dihapus, hanya dinonaktifkan.
- CRUD pelanggan (limit kredit, tempo, daftar harga), pemasok, kategori, gudang dan lokasi (zona atau rak).
- Daftar harga dan harga khusus per pelanggan.
- Impor produk dan pelanggan dari berkas CSV dengan pratinjau dan laporan baris yang gagal. Sediakan templat CSV yang bisa diunduh.

**Pembelian dan penerimaan**

1. Buat PO ke pemasok dengan item, qty, harga beli, dan tanggal perkiraan tiba.
2. Saat barang tiba, buka penerimaan dari PO atau tanpa PO.
3. Per item isi nomor batch, tanggal produksi, tanggal kedaluwarsa, suhu terima, kondisi kemasan, lokasi. Untuk barang berat variabel, isi berat tiap karton (input cepat: satu baris satu karton, atau tempel daftar angka).
4. Penerimaan dengan suhu di atas -18°C atau kemasan rusak diberi tanda dan bisa ditolak sebagian. Nilai ambang suhu ada di pengaturan.
5. Konfirmasi memanggil `confirm_goods_receipt`: batch dan mutasi dibuat, HPP dihitung ulang, hutang pemasok tercatat.

**Stok**

- Daftar stok per produk dengan ringkasan, dan rincian per batch, lokasi, sisa umur simpan, dan riwayat mutasi.
- Stok opname: hitung fisik per batch, selisih menghasilkan mutasi penyesuaian dengan alasan wajib.
- Pindah lokasi dan pembuangan (kedaluwarsa, rusak) dengan alasan.
- Penanda warna sisa umur simpan sesuai ambang, dan penanda stok di bawah `min_stock`.

**Penjualan**

1. Buat order cepat: pilih pelanggan, tambah item (cari SKU atau nama), harga terisi dari daftar harga pelanggan. Cek stok tersedia dan limit kredit ditampilkan saat itu juga.
2. Order disetujui, lalu masuk antrean picking.
3. Layar picking: untuk tiap item, sistem mengusulkan batch FEFO. Petugas memindai atau memilih karton, dan untuk barang berat variabel **menimbang dan mengetik berat aktual** tiap karton. Ganti batch boleh dengan alasan.
4. Konfirmasi picking membuat surat jalan dan mutasi keluar.
5. Terbitkan faktur dari surat jalan: total dihitung dari berat aktual untuk barang berat variabel. Faktur punya tanggal jatuh tempo dari tempo pelanggan.
6. Unduh PDF faktur dan surat jalan, dan salin teks ringkasan untuk dikirim lewat WhatsApp.

**Pembayaran dan piutang**

- Catat pembayaran (tunai, transfer) dan alokasikan ke satu atau beberapa faktur. Pembayaran lebih menjadi saldo pelanggan.
- Daftar piutang dengan aging, filter pelanggan, dan penanda lewat jatuh tempo.
- Kuitansi PDF.

**Pengingat pembayaran lewat WhatsApp (wa.me)**

Tujuan: mengingatkan pelanggan yang belum membayar atau kurang bayar, dengan satu ketukan, tanpa API berbayar dan tanpa pengiriman otomatis.

- Di daftar piutang dan di detail pelanggan, tiap pelanggan yang punya tagihan terbuka punya tombol **Kirim pengingat**. Tombol membuka tautan `https://wa.me/<nomor>?text=<pesan>` di WhatsApp pengguna. Pesan sudah terisi, pengguna yang menekan kirim di WhatsApp. Aplikasi tidak pernah mengirim pesan sendiri.
- **Nomor** disimpan di kolom `wa_nomor` pelanggan. Normalisasi ke format internasional tanpa tanda plus dan tanpa nol di depan (`0812...` menjadi `62812...`). Nomor yang tidak valid ditolak saat disimpan, dengan pesan yang menyebut cara memperbaikinya.
- **Pesan** dibuat dari templat dengan variabel, lalu di-encode dengan `encodeURIComponent`. Pratinjau pesan tampil di dialog dan **boleh diedit** sebelum dibuka. Panjang tautan dijaga di bawah 2.000 karakter. Bila tagihan terlalu banyak, pesan memuat lima faktur tertua dan ringkasan sisanya.
- **Variabel templat:** `{nama_pelanggan}`, `{nama_usaha}`, `{daftar_faktur}`, `{nomor_faktur}`, `{tgl_faktur}`, `{jatuh_tempo}`, `{total}`, `{sudah_dibayar}`, `{sisa}`, `{total_sisa}`, `{hari_terlambat}`, `{info_pembayaran}`. `{info_pembayaran}` diambil dari pengaturan usaha (teks bebas berisi cara dan tujuan pembayaran, diketik pemilik).
- **Empat templat bawaan**, semuanya bisa diedit dan ditambah di Pengaturan, dengan nada sopan dan jelas:

| Templat | Dipakai saat | Isi pokok |
| --- | --- | --- |
| Pengingat jatuh tempo | 0 sampai 3 hari sebelum jatuh tempo | Sapaan, nomor faktur, jumlah, tanggal jatuh tempo, info pembayaran |
| Lewat jatuh tempo | 1 sampai 14 hari terlambat | Sapaan, faktur yang terlambat, jumlah sisa, hari terlambat, permintaan konfirmasi waktu bayar |
| Terlambat lama | lebih dari 14 hari | Daftar faktur terbuka, total sisa, permintaan kepastian tanggal bayar |
| Kurang bayar | Faktur dibayar sebagian | Terima kasih atas pembayaran, jumlah yang sudah diterima, sisa yang masih terbuka |

- Templat dipilih otomatis berdasarkan status tagihan, tapi pengguna bisa menggantinya di dialog.
- Contoh templat "Kurang bayar": `Halo {nama_pelanggan}, terima kasih atas pembayaran Anda ke {nama_usaha}. Untuk faktur {nomor_faktur} (total {total}), pembayaran yang kami terima {sudah_dibayar}, sehingga masih tersisa {sisa}. {info_pembayaran} Mohon konfirmasi jika sudah dibayar. Terima kasih.`
- **Catatan pengingat.** Setelah pengguna membuka WhatsApp, dialog bertanya "Sudah terkirim?". Jawaban ya mencatat satu baris di `payment_reminders` (pelanggan, faktur, templat, waktu, pengguna). Daftar piutang menampilkan "Diingatkan 3 hari lalu" supaya tidak ada pesan ganda. Aplikasi tidak bisa mengetahui sendiri bahwa pesan benar-benar terkirim, jadi catatan ini berdasarkan konfirmasi pengguna.
- **Hormati pelanggan.** Kolom `boleh_diingatkan` pada pelanggan. Bila dimatikan, tombol tidak muncul. Tidak ada kirim massal otomatis. Pengingat gabungan per pelanggan boleh, tapi tetap satu pelanggan satu ketukan.
- Pesan tidak boleh memuat data selain tagihan pelanggan itu sendiri, dan tidak boleh memuat tautan ke aplikasi.

**Retur**

- Buat retur dari faktur: pilih item, qty atau berat, alasan, nasib barang. Credit note bernomor otomatis dan mengurangi piutang. Barang yang kembali ke stok kembali ke batch asalnya.

**Biaya dan laporan**

- Catat biaya per kategori. Laporan laba rugi bulanan: penjualan bersih, HPP, laba kotor, biaya, kerugian kedaluwarsa dan susut, laba bersih.
- Laporan: laba per produk, laba per pelanggan, aging piutang, nilai stok, batch hampir kedaluwarsa, rekap PPh final 0,5% bulanan sebagai pengingat. Semua laporan bisa difilter tanggal dan diekspor ke CSV.

**Beranda**

- Omzet hari ini dan bulan ini, piutang lewat jatuh tempo, stok di bawah minimum, batch kuning dan merah, pesanan menunggu dikirim. Isi beranda menyesuaikan peran (gudang tidak melihat laba).

**Pengaturan**

- Profil usaha, logo, nomor dokumen, sakelar PKP, ambang peringatan, daftar pengguna dan peran.

## 6. Antarmuka, responsif, dan standar anti generik

Kalau skill `impeccable` atau `frontend-design` terpasang di Claude Code, muat dulu sebelum mengerjakan antarmuka. Standar di bawah tetap berlaku di atas apa pun yang dikatakan skill.

**Tiga ukuran layar, tiga susunan.** Rancang dari HP ke atas (mobile first), lalu uji ketiganya di setiap layar.

| Ukuran | Lebar | Susunan | Dipakai oleh |
| --- | --- | --- | --- |
| HP | di bawah 640 px | Satu kolom. Navigasi bawah dengan 4 tujuan utama dan satu menu "Lainnya". Daftar tampil sebagai kartu, bukan tabel lebar. Target sentuh minimal 44 px. Aksi utama menempel di bawah layar | Sales, gudang, driver |
| Tablet | 640–1024 px | Menu samping bisa dilipat. Daftar dan detail berdampingan. Layar picking dan timbang dioptimalkan untuk sentuhan: tombol besar, input angka dengan keypad numerik | Gudang, kasir |
| Desktop | di atas 1024 px | Menu samping tetap. Tabel penuh dengan sort, filter, dan kolom yang bisa disembunyikan. Panel detail di kanan. Pintasan keyboard untuk pencarian dan order baru | Admin, keuangan, owner |

**Aturan responsif yang wajib:**

- Halaman tidak pernah menggulir ke samping. Hanya tabel lebar yang boleh menggulir di dalam wadahnya sendiri.
- Tabel di HP berubah menjadi daftar kartu dengan dua baris informasi utama dan status, bukan tabel yang dikecilkan.
- Gunakan `100dvh` untuk layar penuh di HP, hormati `env(safe-area-inset-*)`, dan jangan biarkan keyboard menutup tombol aksi.
- Input angka memakai `inputmode="decimal"` atau `numeric` agar keypad yang benar muncul.
- Mode terang dan gelap, mengikuti sistem dengan pilihan manual. Kontras diperiksa di keduanya.

**Token desain.** Definisikan sebagai variabel CSS dan pakai terus, jangan menaruh warna langsung di komponen. Nilai awal di bawah boleh disesuaikan setelah logo klien ada, asal tetap konsisten.

| Token | Terang | Gelap | Peran |
| --- | --- | --- | --- |
| `--bg` | `#F4F7F9` | `#0E1417` | Latar halaman, abu kebiruan tipis |
| `--surface` | `#FFFFFF` | `#151D21` | Kartu dan tabel |
| `--ink` | `#14212B` | `#E6EDF1` | Teks utama |
| `--muted` | `#5B6B76` | `#93A3AD` | Teks sekunder |
| `--line` | `#D9E1E6` | `#27343B` | Garis dan batas |
| `--accent` | `#0B6E8A` | `#4FB3CF` | Aksi utama dan tautan |
| `--ok` | `#1E7F4F` | `#4CC38A` | Aman, lunas |
| `--warn` | `#B26A00` | `#F0B24A` | Umur simpan kuning, mendekati jatuh tempo |
| `--crit` | `#B3261E` | `#FF7A70` | Kedaluwarsa, lewat jatuh tempo, stok kritis |

Warna semantik (`--ok`, `--warn`, `--crit`) terpisah dari `--accent` dan tidak dipakai untuk dekorasi. Status selalu dinyatakan dengan **bentuk dan teks**, bukan warna saja: lencana dengan label, ikon, atau garis penanda di tepi baris.

**Tipografi.** Teks isi dan antarmuka memakai IBM Plex Sans, kode batch dan SKU memakai IBM Plex Mono. Muat lewat `next/font`. Semua kolom angka memakai `font-variant-numeric: tabular-nums` dan rata kanan. Skala ukuran tetap: 12, 14, 16, 20, 24, 32 px. Judul memakai `text-wrap: balance`.

**Standar anti generik.** Dilarang:

- gradasi ungu-ke-biru, kaca buram berlebihan, bayangan tebal di mana-mana
- emoji sebagai ikon atau penanda bagian
- kartu bulat berukuran sama untuk semua hal, semuanya rata tengah
- Inter, Space Grotesk, atau komponen shadcn/ui tanpa restyle
- teks isian seperti "Lorem ipsum", "John Doe", atau "Item 1"
- angka yang tidak sejajar, satuan yang tidak konsisten, atau format tanggal campur

Wajib:

- satu set ikon konsisten (misalnya Lucide dengan ketebalan garis seragam)
- istilah kerja klien: karton, pack, batch, surat jalan, piutang, kedaluwarsa. Hindari istilah umum seperti "item" atau "entry" bila ada kata Indonesia yang dipakai di lapangan
- keadaan kosong yang berguna (apa yang harus dilakukan berikutnya), keadaan memuat dengan kerangka (skeleton), dan pesan error yang menyebut apa yang salah dan cara memperbaikinya
- fokus keyboard yang terlihat, label di setiap input, dan `prefers-reduced-motion` dihormati
- format Rupiah `Rp1.250.000`, berat `12,4 kg`, tanggal `7 Des 2026`, lewat satu fungsi format

## 7. PWA yang bisa dipasang

Aplikasi harus lolos syarat pemasangan di Chrome dan Edge (Android dan desktop) dan bisa ditambahkan ke layar utama di Safari iOS. Layani semuanya lewat HTTPS (Vercel sudah menyediakan).

**Manifest** (`/app/manifest.ts` atau `/public/manifest.webmanifest`):

| Kolom | Nilai |
| --- | --- |
| `id` dan `start_url` | `/` (halaman awal setelah login, tidak boleh mengalihkan ke domain lain) |
| `scope` | `/` |
| `name` | `NAMA_USAHA` + " Distribusi" |
| `short_name` | maksimal 12 karakter |
| `lang` | `id` |
| `display` | `standalone` |
| `orientation` | `any` (tablet dipakai portrait dan landscape) |
| `theme_color`, `background_color` | dari token `--accent` dan `--bg` |
| `icons` | 192 px dan 512 px (`purpose: any`), 512 px `maskable`, plus `apple-touch-icon` 180 px |
| `shortcuts` | "Order baru", "Penerimaan barang", "Piutang" |

Buat ikon dari `LOGO` lewat skrip di repo (misalnya `sharp`), dengan area aman 80% untuk ikon maskable. Tambahkan meta `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, dan `theme-color` dengan varian terang dan gelap.

**Service worker (Serwist):**

- Pra-cache cangkang aplikasi: berkas statis, font, ikon, dan halaman offline `/offline`.
- Strategi: aset statis `CacheFirst`, halaman navigasi `NetworkFirst` dengan jatuhan ke halaman offline, panggilan data Supabase **`NetworkOnly`**. Jangan menyimpan respons berisi data keuangan atau token di cache service worker.
- Tidak ada antrean tulis offline di Tahap 1. Bila tidak ada jaringan, aksi yang mengubah data dinonaktifkan dengan pesan jelas "Butuh koneksi untuk menyimpan". Ini disengaja, supaya stok dan faktur tidak ganda.
- Halaman offline menampilkan logo, status koneksi, dan tombol coba lagi.
- **Pembaruan:** bila versi baru tersedia, tampilkan banner "Versi baru siap, muat ulang" dan jangan memaksa muat ulang saat pengguna sedang mengisi form.
- Service worker tidak aktif di mode pengembangan, supaya tidak menyulitkan debugging.

**Pemasangan:**

- Android dan desktop: tangkap `beforeinstallprompt`, simpan, dan tampilkan tombol "Pasang aplikasi" di menu Lainnya, bukan popup yang mengganggu. Sembunyikan bila sudah terpasang (`display-mode: standalone`).
- iOS Safari tidak punya prompt otomatis. Deteksi iOS non-standalone dan tampilkan petunjuk sekali saja, bisa ditutup: "Ketuk Bagikan, lalu Tambah ke Layar Utama".
- Halaman login dan beranda harus berfungsi baik dalam jendela standalone: tombol kembali tersedia di dalam aplikasi, karena mode standalone tidak punya bilah alamat.

**Kriteria lolos:** Lighthouse menandai aplikasi **dapat dipasang** tanpa peringatan, ikon maskable benar, dan pemasangan berhasil di Chrome Android, Chrome atau Edge desktop, dan Safari iOS (uji manual, catat hasil di `README.md`).

## 8. Keamanan dan hak akses

- **Row Level Security aktif di semua tabel.** Tanpa kebijakan eksplisit, akses ditolak. Buat fungsi bantu `auth_role()` yang membaca peran dari `profiles`, dan pakai di kebijakan.
- **Harga beli, HPP, dan laba disembunyikan dari peran gudang dan sales** di level database: jangan hanya menyembunyikan di tampilan. Sediakan view khusus tanpa kolom itu untuk peran tersebut, atau pakai hak akses kolom.
- **Ledger tidak bisa diubah.** `stock_movements` hanya boleh `INSERT`. Koreksi dilakukan dengan mutasi pembalik, bukan `UPDATE` atau `DELETE`. Pasang pemicu yang menolak keduanya.
- Dokumen yang sudah terbit tidak bisa diubah isinya. Pembatalan lewat `cancel_document` dengan alasan.
- Kunci service role hanya dipakai di server dan skrip migrasi, tidak pernah di variabel `NEXT_PUBLIC_*`.
- Validasi semua masukan dengan Zod di server. Pakai query berparameter, tidak merakit SQL dari string.
- Pembatasan percobaan login, kata sandi minimal 10 karakter, dan sesi berakhir bila pengguna dinonaktifkan.
- Header keamanan lewat `next.config`: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan `frame-ancestors 'none'`.
- Berkas foto dan logo di Storage dengan bucket privat untuk foto bukti, dan tautan bertanda tangan berumur pendek.
- Cadangan: aktifkan cadangan otomatis Supabase sesuai paket langganan, dan sediakan skrip `pnpm db:backup` yang menjalankan `pg_dump` ke berkas lokal. Catat prosedur pemulihan di `README.md`.

**Matriks hak akses.** `R` = lihat, `T` = tambah dan ubah, `A` = persetujuan atau pembatalan, tanda hubung = tidak ada akses.

| Fitur | Owner | Admin | Keuangan | Gudang | Sales |
| --- | --- | --- | --- | --- | --- |
| Master produk dan harga jual | R T | R T | R | R | R |
| Harga beli dan HPP | R T | R T | R | - | - |
| Pembelian dan penerimaan | R T A | R T | R | R T (terima) | - |
| Stok dan opname | R T A | R T | R | R T | R |
| Order penjualan | R T A | R T A | R | R | R T (milik sendiri) |
| Picking dan surat jalan | R T | R T | R | R T | - |
| Faktur | R T A | R T A | R | - | R (milik sendiri) |
| Pembayaran, piutang, pengingat WhatsApp | R T A | R T | R T | - | R (milik sendiri) |
| Retur | R T A | R T | R | R T (terima fisik) | - |
| Biaya dan laporan laba | R T A | R | R T | - | - |
| Pengaturan dan pengguna | R T A | - | - | - | - |
| Audit log | R | - | - | - | - |

## 9. Deploy sampai live

Target: aplikasi berjalan di URL produksi, dengan database produksi yang terpisah dari pengembangan, dan akun owner bisa login dari HP.

**Variabel lingkungan** (daftar di `.env.example`, nilai asli tidak pernah dikomit):

| Variabel | Dipakai di | Rahasia? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | klien dan server | tidak |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (kunci publik atau publishable) | klien dan server | tidak, tapi dilindungi RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | server saja | **ya** |
| `NEXT_PUBLIC_APP_URL` | tautan dan manifest | tidak |

**Langkah:**

1. **Repositori.** Buat repositori GitHub `REPO_GITHUB`, dorong kode, dan pastikan `.env*` ada di `.gitignore`.
2. **Proyek Supabase pengembangan dan produksi.** Dua proyek terpisah di region Singapura. Kalau pemilik belum punya, minta pemilik membuatnya atau memberi akses. Jangan memakai satu database untuk keduanya.
3. **Migrasi.** Hubungkan Supabase CLI ke proyek (`supabase link`), jalankan `supabase db push`, lalu `seed.sql` (peran, kategori awal, satu baris `settings`, empat templat pengingat). Jalankan uji RLS terhadap proyek pengembangan sebelum menyentuh produksi.
4. **Akun owner pertama.** Buat lewat dasbor Supabase atau skrip sekali pakai, dengan `OWNER_EMAIL`, lalu isi `profiles` dengan peran `owner`. Kata sandi sementara diberikan pemilik secara terpisah dan diganti saat login pertama. Jangan menaruh kata sandi di repositori atau di log.
5. **Pengaturan Auth Supabase.** Isi Site URL dengan URL produksi, tambahkan URL pratinjau Vercel ke daftar redirect yang diizinkan, dan matikan pendaftaran mandiri.
6. **Proyek Vercel.** Impor repositori, set framework Next.js, pakai pnpm, dan isi variabel lingkungan untuk Production dan Preview (pratinjau menunjuk ke proyek Supabase pengembangan, bukan produksi). Set region fungsi ke Singapura (`sin1`) agar dekat dengan database.
7. **Deploy pratinjau** dari cabang fitur, uji, lalu gabungkan ke `main` untuk deploy produksi.
8. **Domain.** Bila `DOMAIN` diberikan, tambahkan di Vercel, arahkan DNS sesuai petunjuk Vercel, dan perbarui `NEXT_PUBLIC_APP_URL` serta Site URL Supabase. Bila tidak, pakai domain `.vercel.app` dan catat di README.
9. **Uji asap produksi** (daftar di bawah) dan catat hasilnya.
10. **Serah terima:** tulis di `README.md` URL produksi, cara menambah pengguna, cara memasang PWA di Android, iOS, dan desktop, cara mencadangkan, dan cara memulihkan.

**Uji asap produksi** (semua harus lolos sebelum menyatakan live):

- Halaman login terbuka lewat HTTPS tanpa peringatan, owner bisa masuk dan keluar.
- Pengguna bukan owner tidak bisa membuka Pengaturan, dan peran gudang tidak melihat harga beli.
- Satu siklus penuh dengan data uji yang diberi label: buat produk, terima barang dengan batch, buat order, picking FEFO, terbit faktur, catat pembayaran sebagian, buka tombol pengingat WhatsApp dan periksa pratinjau pesannya.
- Unduh PDF faktur dan periksa tampilannya.
- Tombol "Pasang aplikasi" muncul di Chrome Android atau desktop, dan petunjuk muncul di iOS Safari.
- Hapus semua data uji dari produksi (atau tandai dan batalkan lewat prosedur resmi) sebelum diserahkan.

Bila ada tahap yang butuh akses, kunci, atau persetujuan yang tidak kamu punya, **berhenti di tahap itu**, tulis persis apa yang dibutuhkan, dan lanjutkan setelah diberikan. Jangan membuat akun, mengubah tagihan, atau mengganti domain tanpa diminta.

## 10. Pengujian dan kriteria selesai

**Uji unit (Vitest)** untuk logika murni, dengan angka yang dihitung tangan di dalam uji:

- konversi satuan (karton ke pack ke gram) dan pembulatan
- alokasi FEFO: batch terdekat dipilih lebih dulu, batch kedaluwarsa dilewati, stok kurang ditandai
- HPP rata-rata bergerak setelah beberapa penerimaan dengan harga berbeda
- tagihan barang berat variabel dari berat aktual, termasuk selisih dengan estimasi
- total faktur non-PKP dan PKP (DPP 11/12 × tarif 12% setara 11% dari harga jual)
- alokasi pembayaran sebagian ke beberapa faktur, dan aging piutang di batas 7, 14, 30 hari
- pembuatan pesan pengingat: variabel terisi benar, nomor dinormalisasi (`0812...` ke `62812...`), pesan di-encode benar, panjang tautan dibatasi

**Uji database dan RLS:** untuk tiap peran, coba aksi yang boleh dan yang dilarang, termasuk `UPDATE` dan `DELETE` pada ledger, membaca harga beli sebagai gudang, dan membaca data pelanggan milik sales lain. Semua aksi terlarang harus ditolak.

**Uji E2E (Playwright)** di tiga ukuran layar: 390 × 844 (HP), 820 × 1180 (tablet), 1440 × 900 (desktop). Alur wajib: login, tambah produk, terima barang, order, picking dan timbang, faktur, pembayaran sebagian, tombol pengingat, retur. Tangkap tangkapan layar tiap halaman utama di tiga ukuran dan periksa tidak ada gulir ke samping, teks terpotong, atau tombol di luar layar.

**Aksesibilitas dan kinerja:** jalankan axe-core pada halaman utama tanpa pelanggaran serius. Lighthouse di profil HP untuk beranda, daftar stok, dan layar picking: Performance, Accessibility, dan Best Practices masing-masing 90 atau lebih, dan PWA dapat dipasang.

**Kriteria selesai.** Tahap 1 dinyatakan selesai bila semua butir ini benar:

- [ ] Semua modul di bagian 5 bisa dijalankan dari antarmuka, termasuk pengingat WhatsApp
- [ ] Aturan 1 sampai 15 di bagian 2 ditegakkan di database dan lolos uji
- [ ] Uji unit, RLS, dan E2E hijau di CI (GitHub Actions)
- [ ] Tampilan benar di tiga ukuran layar dan di mode terang dan gelap
- [ ] Tidak ada pelanggaran daftar "Dilarang" di bagian 6
- [ ] Aplikasi live di URL produksi dan uji asap lolos
- [ ] PWA terpasang dan berjalan di Android, desktop, dan iOS
- [ ] Data uji dihapus dari produksi, akun owner berfungsi
- [ ] `README.md` dan `DECISIONS.md` lengkap, `.env.example` ada, tidak ada rahasia di repositori
- [ ] Laporan akhir ditulis: apa yang selesai, apa yang tidak, dan keputusan yang perlu dibuat pemilik

## 11. Urutan kerja

Kerjakan berurutan. Di akhir tiap fase, jalankan uji, komit, dan tulis tiga baris laporan: apa yang selesai, apa yang diputuskan sendiri, apa yang dibutuhkan berikutnya. Berhenti untuk konfirmasi hanya di fase yang bertanda "berhenti".

| Fase | Isi | Hasil yang bisa dicek |
| --- | --- | --- |
| 0. Fondasi | Proyek Next.js, TypeScript, Tailwind, token desain, font, ikon, struktur folder, CI, `.env.example`, `README.md`, `DECISIONS.md` | Halaman kosong berdesain benar di tiga ukuran dan dua mode |
| 1. Database | Migrasi skema, enum, indeks, RLS, fungsi RPC, view, pemicu ledger, seed | Uji RLS dan uji fungsi hijau di proyek pengembangan. **Berhenti**: tampilkan skema untuk disetujui |
| 2. Masuk dan cangkang | Auth, peran, tata letak responsif (navigasi bawah, menu samping), halaman Pengaturan, PWA dasar | Login berfungsi, bisa dipasang |
| 3. Master data | Produk, satuan, pelanggan, pemasok, harga, gudang, impor CSV | Data master bisa diisi dan diimpor |
| 4. Pembelian dan stok | PO, penerimaan dengan batch dan suhu, berat karton, daftar stok, opname, pindah, buang | Stok bertambah benar, HPP terhitung |
| 5. Penjualan | Order, cek limit kredit, picking FEFO dan timbang, surat jalan, faktur, PDF | Satu siklus order sampai faktur dengan angka benar |
| 6. Pembayaran, retur, pengingat | Pembayaran dan alokasi, piutang dan aging, retur dan credit note, tombol pengingat WhatsApp dengan templat dan catatan | Pesan pengingat terisi benar, piutang berkurang sesuai |
| 7. Keuangan dan beranda | Biaya, laporan laba rugi dan laba per produk atau pelanggan, rekap PPh final, beranda per peran, ekspor CSV | Angka laporan cocok dengan hitungan tangan di uji |
| 8. Kualitas | Poles tampilan, keadaan kosong dan error, aksesibilitas, E2E tiga ukuran layar, Lighthouse | Kriteria bagian 10 terpenuhi |
| 9. Live | Deploy sesuai bagian 9, uji asap, uji pemasangan PWA, serah terima | URL produksi aktif. **Berhenti**: serahkan ke pemilik dengan laporan akhir |

**Aturan kerja:**

- Komit kecil dengan pesan berbahasa Indonesia yang menjelaskan alasannya.
- Jangan membuka fase berikutnya bila uji fase sekarang merah.
- Bila sebuah aturan di dokumen ini bertentangan dengan kenyataan teknis, jangan diam-diam menyimpang. Catat di `DECISIONS.md`, pilih opsi paling aman untuk data, dan laporkan.
- Jangan menambah fitur di luar cakupan Tahap 1. Simpan ide di `BACKLOG.md`.
- Jangan menyimpan data pelanggan nyata, nomor rekening, atau kata sandi di repositori, log, atau data seed.
- Laporan akhir ditulis di `HANDOVER.md`: ringkasan, URL, cara memakai, hasil uji, daftar yang belum dikerjakan, dan keputusan yang menunggu pemilik.

**Prompt pembuka yang ditempel ke Claude Code** (setelah dokumen ini disimpan sebagai `PROMPT.md` di folder proyek):

```
Baca PROMPT.md di folder ini sampai habis. Itu adalah spesifikasi lengkap aplikasi
distribusi frozen food yang harus kamu bangun sampai live dan bisa dipasang sebagai PWA.
Mulai dari Fase 0. Ikuti urutan fase di bagian 11, patuhi aturan kerja dan kriteria
selesai, dan catat keputusanmu di DECISIONS.md. Sebelum mulai, tampilkan daftar
variabel di bagian 1 yang masih kosong dan tanyakan nilainya dalam satu pesan.
```

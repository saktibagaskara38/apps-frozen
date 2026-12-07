# Serah terima Tahap 1

**URL produksi:** https://apps-frozen.vercel.app (Vercel Hobby, region Singapura) · **Database:** Supabase Free, satu proyek.
**Cabang yang dideploy:** `claude/upbeat-sagan-spm9o1` (repositori belum punya `main`).

## Apa yang selesai
Fase 0–8 dari `PROMPT.md`: fondasi PWA, skema database + RLS + fungsi transaksional, masuk dan peran, master data + impor CSV, pembelian dan stok per batch (FEFO, catch weight, HPP rata-rata), penjualan (order, persetujuan kredit, picking, surat jalan, faktur PDF), pembayaran/alokasi/piutang/retur, pengingat WhatsApp (`wa.me`, templat bisa diedit), kuitansi PDF, biaya, laporan (laba rugi, laba per produk/pelanggan, aging, nilai stok, kedaluwarsa, rekap PPh) + ekspor CSV, beranda per peran.

## Cara memakai (ringkas)
1. Masuk dengan akun owner; ganti sandi bila diminta. Pengaturan: isi nama usaha, alamat, info pembayaran, status PKP.
2. Master data: kategori, produk, lokasi gudang (termasuk satu lokasi karantina), pelanggan (nomor WA, limit, tempo), daftar harga.
3. Pembelian: PO (opsional) → Terima barang (draft) → Konfirmasi → stok dan HPP terbentuk.
4. Penjualan: Order baru → (setujui bila melewati limit) → Picking (usulan FEFO, timbang karton) → Terbitkan faktur → PDF.
5. Piutang: Catat pembayaran (alokasi otomatis ke faktur tertua), Kirim pengingat WhatsApp lalu tekan "Sudah saya kirim".
6. Pengguna lain: Pengaturan → Kelola pengguna (sandi sementara tampil sekali).

## Hasil uji (dijalankan di lingkungan pengembangan)
- Unit (Vitest): 68 lulus. Typecheck dan lint bersih. Build produksi sukses.
- Database + RLS (`scripts/db-local.sh`, Postgres 16 lokal): alur penuh dan penolakan aksi terlarang per peran lulus (dijalankan pada Fase 1–4; Fase 5–8 tidak mengubah database).
- E2E Playwright di HP/tablet/desktop: 69 lulus (rute tertutup bagi yang belum masuk, axe, tanpa gulir ke samping pada halaman masuk, terang/gelap).
- Lighthouse halaman Masuk (profil HP, server lokal): Accessibility 100, Best Practices 100, Performance 87 — lambat karena sandbox tidak bisa menjangkau Supabase (waktu respons dokumen 7 dtk); **jalankan ulang di URL produksi**.

## Yang BELUM dikerjakan / belum terbukti
- Alur E2E dengan login dijalankan terhadap **tiruan Supabase lokal** (`scripts/uji-lokal`: Auth + PostgREST tiruan di atas Postgres asli dengan RLS aktif), bukan terhadap produksi. Alurnya: produk → pemasok/harga/pelanggan → terima barang → order → picking → faktur + PDF → pembayaran sebagian → pengingat WA → kuitansi → retur → biaya → 7 laporan → beranda: 7 uji lulus. Beda tiruan dengan Supabase asli (misalnya Storage, Edge Function pengguna) tetap mungkin ada; pengelolaan pengguna dan unggah bukti biaya belum teruji.
- Uji pemasangan PWA di Android, desktop, iOS: belum (butuh perangkat). Lihat daftar periksa di bawah.
- Lighthouse untuk beranda/stok/picking (butuh login), uji asap produksi penuh.
- PDF credit note (nomor sudah ada pada retur), pemindaian barcode, dll. ada di `BACKLOG.md`.

## Yang perlu Anda lakukan
1. **Supabase → Authentication:** matikan pendaftaran mandiri (Allow new users to sign up = off), sandi minimal 10 karakter, isi Site URL = `https://apps-frozen.vercel.app`.
2. **Vercel → Settings → Git:** set Production Branch ke cabang yang dipakai (atau buat `main` dan gabungkan).
3. Isi data awal asli lewat aplikasi; tidak ada data uji di produksi.
4. Pasang PWA dan centang: Android Chrome "Instal aplikasi" · desktop Chrome ikon instal di bilah alamat · iOS Safari Bagikan → Tambahkan ke Layar Utama; buka lalu cek mode offline menampilkan halaman "offline".
5. Putuskan: perlu akun uji terpisah untuk E2E? PDF credit note? Pengiriman WhatsApp otomatis (saat ini manual lewat `wa.me`)?

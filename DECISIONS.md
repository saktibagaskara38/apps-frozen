# Keputusan yang diambil sendiri

| # | Keputusan | Alasan |
| --- | --- | --- |
| 1 | TypeScript dikunci 5.9.3 (bukan 7.x), ESLint 9.39.5 (bukan 10), @types/node 22 | Versi terbaru di registry belum tentu didukung penuh oleh Next 16 dan eslint-config-next. Versi lain dikunci ke yang stabil terbaru. |
| 2 | Build memakai `next build --webpack` | Serwist (`@serwist/next`) butuh webpack; Turbopack bawaan Next 16 belum didukung. |
| 3 | Font IBM Plex disalin ke `app/fonts` dan dimuat lewat `next/font/local` | Tidak bergantung pada Google Fonts saat build; lisensi OFL. |
| 4 | Tema gelap: mengikuti sistem, bisa dipaksa lewat atribut `data-theme` di `<html>` | Pilihan manual akan dibuat di Fase 2. |
| 5 | Placeholder bisnis: "Nama Usaha", ikon sementara huruf "D" | Pemilik belum mengisi `NAMA_USAHA` dan `LOGO`. Ikon dibuat ulang dengan `pnpm icons` setelah `public/logo.svg` atau `logo.png` ada. |
| 6 | Hosting dan database memakai paket gratis (Vercel Hobby, Supabase Free, domain `.vercel.app`) | Permintaan pemilik. Catatan: Supabase Free menjeda proyek yang tidak aktif 7 hari dan tidak punya cadangan otomatis, jadi `pnpm db:backup` wajib dijalankan rutin (Fase 9). Vercel Hobby secara aturan untuk pemakaian non-komersial; pemilik perlu menimbangnya. |
| 7 | Playwright memakai Chromium bawaan lewat env `PW_CHROMIUM` bila ada | Browser sandbox tidak sama dengan versi paket; di CI memakai `playwright install`. |
| 8 | Hanya **satu** proyek Supabase (`apps-frozen`, ref `jedvlluwartiszbxvuav`, Singapura, paket Free) untuk pengembangan sekaligus produksi | Permintaan pemilik. Menyimpang dari bagian 9 PROMPT.md (dua proyek terpisah). Risiko: Preview Vercel dan uji menyentuh data yang sama dengan produksi. Mitigasi: semua data uji diberi label "Contoh/UJI" dan dihapus sebelum serah terima; uji RLS memakai pengguna uji yang dibuat dan dihapus sendiri; migrasi dijalankan hati-hati karena langsung ke produksi; Preview Vercel dibatasi (tidak memakai kunci service role). Bisa dipisah nanti dengan membuat proyek kedua dan `supabase db push`. |

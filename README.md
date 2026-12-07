# Aplikasi Distribusi Frozen Food (Tahap 1)

Aplikasi web untuk usaha perorangan distribusi frozen food: master data, pembelian dan stok per batch (FEFO), penjualan, faktur dan surat jalan PDF, pembayaran dan piutang, retur, pengingat WhatsApp, biaya, dan laporan. Bisa dipasang sebagai PWA.

- Spesifikasi lengkap: `PROMPT.md`
- Keputusan teknis dan penyimpangan: `DECISIONS.md`
- Ide di luar Tahap 1: `BACKLOG.md`
- Serah terima, cara memakai, dan hasil uji: `HANDOVER.md`

## Menjalankan

```bash
pnpm install
cp .env.example .env.local   # isi URL dan kunci publik Supabase
pnpm dev
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `pnpm lint` / `pnpm typecheck` | Pemeriksaan kode |
| `pnpm test` | Uji unit (Vitest) |
| `pnpm test:e2e` | Uji E2E (Playwright) di tiga ukuran layar; uji alur masuk butuh `E2E_EMAIL` dan `E2E_SANDI` akun uji |
| `scripts/db-local.sh` | Migrasi, seed, dan uji alur plus RLS di Postgres lokal |
| `pnpm build` | Build produksi |
| `pnpm icons` | Membuat ulang ikon PWA |

## Struktur

- `app/(app)/…` halaman per modul, `app/api/…` PDF dan CSV
- `lib/…` logika murni (validasi, format, pengingat, laporan)
- `supabase/migrations` skema, fungsi, RLS; `supabase/functions/admin-users` pengelolaan pengguna; `supabase/tests` uji SQL

## Keamanan

Tidak ada rahasia di repositori. Kunci service role hanya ada di Edge Function Supabase. Akses data dijaga RLS per peran; harga beli dan HPP hanya terbaca owner, admin, dan keuangan.

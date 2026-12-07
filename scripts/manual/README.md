# Alat pembuat tangkapan layar manual book

Hanya untuk pengembangan. Data **fiktif**; jangan dijalankan ke database produksi.

1. Postgres lokal: jalankan migrasi, `supabase/seed.sql`, lalu `data-demo.sql` (setelah `supabase/tests/00_supabase_stub.sql`).
2. Buat role `mock` (superuser, sandi `mock`), lalu `node mock-supabase.cjs` (butuh paket `pg`). Ini tiruan REST/auth Supabase di port 54321.
3. `.env.local`: `NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=demo`, lalu `npx next dev --webpack -p 3100`.
4. Masuk dengan email apa pun dari data demo (mis. `rina@belujaya.example`) dan sandi bebas.

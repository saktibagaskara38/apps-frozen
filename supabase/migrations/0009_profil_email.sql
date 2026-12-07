-- 0009: email pada profil (disalin saat pengguna dibuat) agar daftar pengguna bisa ditampilkan tanpa akses ke auth.users
alter table profiles add column if not exists email text;

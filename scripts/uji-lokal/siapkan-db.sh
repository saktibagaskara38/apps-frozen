#!/usr/bin/env bash
# Membuat database uji lokal "frozen_uji" lengkap dengan migrasi, seed, dan akun uji. Dijalankan sebagai root di sandbox.
set -euo pipefail
cd "$(dirname "$0")/../.."
P="su postgres -c"
$P "psql -qc 'drop database if exists frozen_uji'" ; $P "psql -qc 'create database frozen_uji'"
run() { cat "$1" | $P "psql -q -v ON_ERROR_STOP=1 -d frozen_uji -f -" >/dev/null; }
run supabase/tests/00_supabase_stub.sql
$P "psql -q -d frozen_uji -c 'alter table auth.users add column password text'"
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/seed.sql
cat <<SQL | $P "psql -q -v ON_ERROR_STOP=1 -d frozen_uji -f -"
insert into auth.users (id, email, password) values ('00000000-0000-0000-0000-0000000000a1','owner@uji.test','UjiSandi123'),('00000000-0000-0000-0000-0000000000a2','gudang@uji.test','UjiSandi123'),('00000000-0000-0000-0000-0000000000a3','sales@uji.test','UjiSandi123');
insert into profiles (user_id, nama, email, peran, harus_ganti_sandi) values
 ('00000000-0000-0000-0000-0000000000a1','Owner Uji','owner@uji.test','owner',false),
 ('00000000-0000-0000-0000-0000000000a2','Gudang Uji','gudang@uji.test','gudang',false),
 ('00000000-0000-0000-0000-0000000000a3','Sales Uji','sales@uji.test','sales',false);
grant all on all tables in schema auth to authenticated;
SQL
echo "frozen_uji siap"

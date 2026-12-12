#!/usr/bin/env bash
# Membuat database lokal bersih, menerapkan migrasi + seed, lalu menjalankan uji SQL.
# Pakai: PGURL=postgres://... scripts/db-local.sh  (default: database "frozen" lewat psql biasa)
set -euo pipefail
cd "$(dirname "$0")/.."
PSQL="${PSQL:-psql -q -v ON_ERROR_STOP=1}"
$PSQL -f supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do $PSQL -f "$f" >/dev/null; done
$PSQL -f supabase/seed.sql >/dev/null
for f in supabase/tests/[0-9][0-9]_*.sql; do [ "$f" = supabase/tests/00_supabase_stub.sql ] && continue; echo "== $f"; $PSQL -f "$f"; done

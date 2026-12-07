-- Uji "lihat sebagai": owner dapat menurunkan peran lewat header; peran lain tidak bisa menaikkan.
-- Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
do $$
declare
  u_owner uuid := '00000000-0000-0000-0000-0000000000a1'; u_sales uuid := '00000000-0000-0000-0000-0000000000a2';
  r user_role;
begin
  insert into auth.users (id, email) values (u_owner, 'o2@t'), (u_sales, 's2@t');
  insert into profiles (user_id, nama, peran) values (u_owner, 'Owner TAMPIL', 'owner'), (u_sales, 'Sales TAMPIL', 'sales');

  perform set_config('request.jwt.claim.sub', u_owner::text, true);
  perform set_config('request.headers', '{}', true);
  select auth_role() into r; if r is distinct from 'owner' then raise exception 'GAGAL: owner tanpa header harus owner, dapat %', r; end if;
  perform set_config('request.headers', '{"x-peran-tampilan":"gudang"}', true);
  select auth_role() into r; if r is distinct from 'gudang' then raise exception 'GAGAL: owner dengan header gudang harus gudang, dapat %', r; end if;
  perform set_config('request.headers', '{"x-peran-tampilan":"root"}', true);
  select auth_role() into r; if r is distinct from 'owner' then raise exception 'GAGAL: nilai asing diabaikan, dapat %', r; end if;

  perform set_config('request.jwt.claim.sub', u_sales::text, true);
  perform set_config('request.headers', '{"x-peran-tampilan":"owner"}', true);
  select auth_role() into r; if r is distinct from 'sales' then raise exception 'GAGAL: sales tidak boleh naik ke owner, dapat %', r; end if;
  perform set_config('request.headers', '{"x-peran-tampilan":"admin"}', true);
  select auth_role() into r; if r is distinct from 'sales' then raise exception 'GAGAL: sales tidak boleh naik ke admin, dapat %', r; end if;
  raise notice 'OK: uji tampilan peran lulus';
end $$;
rollback;

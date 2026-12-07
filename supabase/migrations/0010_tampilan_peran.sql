-- Owner boleh "melihat sebagai" peran lain tanpa masuk ke akun lain.
-- Aplikasi mengirim header x-peran-tampilan pada setiap permintaan data. Header HANYA dihormati bila pemanggil
-- sungguh-sungguh owner aktif, dan HANYA untuk menurunkan hak ke peran lain. Peran lain yang mengirim header
-- tidak berpengaruh, jadi tidak ada jalur kenaikan hak.
create or replace function auth_role() returns user_role language sql stable security definer set search_path = public as $$
  select case
           when p.peran = 'owner' and h.v in ('admin', 'keuangan', 'gudang', 'sales') then h.v::user_role
           else p.peran
         end
  from profiles p
  cross join lateral (
    select nullif(case when nullif(current_setting('request.headers', true), '') is null then null
                       else (current_setting('request.headers', true))::json ->> 'x-peran-tampilan' end, '') as v
  ) h
  where p.user_id = auth.uid() and p.aktif
$$;

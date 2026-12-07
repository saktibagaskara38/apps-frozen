-- 0008: penanda wajib ganti kata sandi, bucket Storage

alter table profiles add column harus_ganti_sandi boolean not null default false;

-- Pengguna menandai sandinya sudah diganti (hanya baris miliknya sendiri)
create function mark_password_changed() returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles set harus_ganti_sandi = false where user_id = auth.uid();
end $$;
revoke all on function mark_password_changed() from public, anon;
grant execute on function mark_password_changed() to authenticated;

-- Selalu ada minimal satu owner aktif: owner terakhir tidak bisa diturunkan, dinonaktifkan, atau dihapus
create function guard_last_owner() returns trigger language plpgsql set search_path = public as $$
begin
  if old.peran = 'owner' and old.aktif and (tg_op = 'DELETE' or new.peran <> 'owner' or not new.aktif)
     and not exists (select 1 from profiles p where p.peran = 'owner' and p.aktif and p.id <> old.id) then
    raise exception 'Harus ada minimal satu owner aktif. Jadikan pengguna lain owner lebih dulu.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger profiles_last_owner before update or delete on profiles for each row execute function guard_last_owner();

-- Logo usaha: bucket publik (bukan data sensitif), hanya owner yang boleh mengubah.
-- Foto bukti: bucket privat, diakses lewat tautan bertanda tangan berumur pendek.
insert into storage.buckets (id, name, public) values ('logo', 'logo', true), ('bukti', 'bukti', false) on conflict (id) do nothing;

create policy logo_write on storage.objects for all to authenticated
  using (bucket_id = 'logo' and has_role('owner')) with check (bucket_id = 'logo' and has_role('owner'));
create policy bukti_rw on storage.objects for all to authenticated
  using (bucket_id = 'bukti' and has_role('owner','admin','keuangan','gudang'))
  with check (bucket_id = 'bukti' and has_role('owner','admin','keuangan','gudang'));

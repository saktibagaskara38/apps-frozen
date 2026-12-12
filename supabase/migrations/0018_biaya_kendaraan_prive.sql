-- 0016: biaya per kendaraan, prive, dan penerima gaji
-- Kategori biaya punya jenis: operasional (mengurangi laba) atau prive (ambilan owner, bukan biaya usaha, tidak
-- mengurangi laba). Biaya boleh ditandai kendaraan (BBM, servis, pajak) dan penerima (nama karyawan untuk gaji, atau prive).
alter table expense_categories add column jenis text not null default 'operasional' check (jenis in ('operasional','prive'));

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(btrim(nama)) between 2 and 60),
  plat text,
  aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create unique index vehicles_nama_unik on vehicles (lower(btrim(nama)));
select attach_standard_triggers('vehicles');

alter table expenses
  add column vehicle_id uuid references vehicles(id),
  add column penerima text check (penerima is null or char_length(btrim(penerima)) between 2 and 80);
create index on expenses (vehicle_id) where vehicle_id is not null;

insert into expense_categories (nama, jenis) values ('Prive', 'prive') on conflict (nama) do update set jenis = 'prive';
insert into expense_categories (nama) values ('Servis kendaraan'), ('Pajak kendaraan'), ('Parkir dan tol') on conflict (nama) do nothing;

alter table vehicles enable row level security;
create policy vehicles_sel on vehicles for select to authenticated using (has_role('owner','admin','keuangan'));
create policy vehicles_mod on vehicles for all to authenticated using (has_role('owner','keuangan')) with check (has_role('owner','keuangan'));
grant select, insert, update, delete on vehicles to authenticated;

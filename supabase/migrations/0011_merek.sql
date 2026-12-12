-- 0011: merek produk. Satu produk boleh punya beberapa merek (banyak-ke-banyak); aplikasi mewajibkan minimal satu.
create table brands (
  id uuid primary key default gen_random_uuid(), nama text not null unique, aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table product_brands (
  product_id uuid not null references products(id) on delete cascade,
  brand_id uuid not null references brands(id),
  created_at timestamptz not null default now(),
  primary key (product_id, brand_id));
create index on product_brands (brand_id);

select attach_standard_triggers('brands');

-- Produk yang sudah ada diberi merek bawaan agar aturan "setiap produk punya merek" langsung terpenuhi.
insert into brands (nama) select 'Tanpa merek' where exists (select 1 from products) on conflict (nama) do nothing;
insert into product_brands (product_id, brand_id)
select p.id, b.id from products p cross join brands b where b.nama = 'Tanpa merek'
on conflict do nothing;

alter table brands enable row level security;
alter table product_brands enable row level security;
create policy brands_sel on brands for select to authenticated using (has_role('owner','admin','keuangan','gudang','sales'));
create policy brands_mod on brands for all to authenticated using (has_role('owner','admin')) with check (has_role('owner','admin'));
create policy product_brands_sel on product_brands for select to authenticated using (has_role('owner','admin','keuangan','gudang','sales'));
create policy product_brands_mod on product_brands for all to authenticated using (has_role('owner','admin')) with check (has_role('owner','admin'));
grant select on brands, product_brands to authenticated;
grant insert, update, delete on brands, product_brands to authenticated;

-- 0002: master data
create table categories (
  id uuid primary key default gen_random_uuid(), nama text not null unique, aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  nama text not null,
  category_id uuid references categories(id),
  tracking tracking_type not null default 'fixed',
  base_uom text not null default 'pack',
  pricing_unit pricing_unit_t not null default 'pack',
  shelf_life_days integer check (shelf_life_days > 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  izin_edar_bpom text, halal_no text,
  aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  check ((tracking = 'catch_weight' and pricing_unit in ('kg','karton') and base_uom = 'karton')
      or (tracking = 'fixed' and pricing_unit in ('pack','karton')))
);
create index on products (category_id);

create table product_uoms (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  nama text not null,
  faktor_ke_dasar integer not null check (faktor_ke_dasar > 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  unique (product_id, nama));

-- Faktor satuan "karton" terhadap satuan dasar (1 bila tidak ada)
create function pack_factor(p_product uuid) returns integer language sql stable as $$
  select coalesce((select faktor_ke_dasar from product_uoms where product_id = p_product and lower(nama) = 'karton'), 1)
$$;

-- Nilai baris: kg = berat aktual x harga/kg; pack = qty dasar x harga; karton = qty dasar / faktor x harga. Pembulatan setengah ke atas.
create function line_total(p_unit pricing_unit_t, p_qty_dasar bigint, p_berat_gram bigint, p_factor integer, p_harga bigint)
returns bigint language sql immutable as $$
  select case p_unit
    when 'kg' then (p_berat_gram * p_harga + 500) / 1000
    when 'pack' then p_qty_dasar * p_harga
    when 'karton' then (p_qty_dasar * p_harga + p_factor / 2) / p_factor end
$$;

create table suppliers (
  id uuid primary key default gen_random_uuid(), nama text not null, kontak text, telp text, alamat text,
  aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table price_lists (
  id uuid primary key default gen_random_uuid(), nama text not null unique, aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table price_list_items (
  id uuid primary key default gen_random_uuid(),
  price_list_id uuid not null references price_lists(id),
  product_id uuid not null references products(id),
  harga bigint not null check (harga >= 0), -- per satuan harga produk
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  unique (price_list_id, product_id));

create table customers (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  tipe customer_type not null default 'toko',
  price_list_id uuid references price_lists(id),
  sales_user_id uuid references auth.users(id),
  limit_kredit bigint not null default 0 check (limit_kredit >= 0),
  tempo_hari integer not null default 0 check (tempo_hari >= 0),
  alamat text, telp text,
  wa_nomor text check (wa_nomor is null or wa_nomor ~ '^62[0-9]{8,13}$'),
  boleh_diingatkan boolean not null default true,
  aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on customers (sales_user_id);

create table customer_prices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  product_id uuid not null references products(id),
  harga bigint not null check (harga >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  unique (customer_id, product_id));

-- Harga berlaku: harga khusus pelanggan, lalu daftar harga pelanggan
create function resolve_price(p_customer uuid, p_product uuid) returns bigint language sql stable as $$
  select coalesce(
    (select harga from customer_prices where customer_id = p_customer and product_id = p_product),
    (select pli.harga from customers c join price_list_items pli on pli.price_list_id = c.price_list_id
      where c.id = p_customer and pli.product_id = p_product))
$$;

create table warehouses (
  id uuid primary key default gen_random_uuid(), nama text not null, alamat text, aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table locations (
  id uuid primary key default gen_random_uuid(),
  warehouse_id uuid not null references warehouses(id),
  kode text not null, nama text not null,
  tipe location_type not null default 'normal',
  aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  unique (warehouse_id, kode));

-- Biaya dan HPP: tabel terpisah agar RLS bisa menyembunyikannya dari gudang dan sales
create table product_costs (
  product_id uuid primary key references products(id),
  hpp_per_unit bigint not null default 0, -- per satuan dasar (fixed) atau per kg (catch_weight)
  harga_beli_terakhir bigint,
  updated_at timestamptz not null default now());

create table batch_costs (
  batch_id uuid primary key, -- FK ditambahkan di 0003
  hpp_per_unit bigint not null default 0);

create table line_costs (
  ref_type text not null check (ref_type in ('po_item','receipt_item','receipt','invoice_item','return_item')),
  ref_id uuid not null,
  harga_per_unit bigint check (harga_per_unit >= 0),
  biaya_angkut bigint not null default 0 check (biaya_angkut >= 0),
  hpp_total bigint,
  primary key (ref_type, ref_id));

select attach_standard_triggers(t) from unnest(array['categories','products','product_uoms','suppliers','price_lists','price_list_items','customers','customer_prices','warehouses','locations']::regclass[]) t;

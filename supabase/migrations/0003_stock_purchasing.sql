-- 0003: batch, ledger stok, pembelian
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  nomor text unique,
  supplier_id uuid not null references suppliers(id),
  tgl date not null default current_date,
  tgl_perkiraan_tiba date,
  status po_status not null default 'draft',
  catatan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  po_id uuid not null references purchase_orders(id),
  product_id uuid not null references products(id),
  qty_pesan_dasar integer not null check (qty_pesan_dasar > 0), -- harga beli ada di line_costs ('po_item')
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on purchase_order_items (po_id);

create table goods_receipts (
  id uuid primary key default gen_random_uuid(),
  nomor text unique,
  po_id uuid references purchase_orders(id),
  supplier_id uuid not null references suppliers(id),
  tgl date not null default current_date,
  no_surat_jalan_pemasok text,
  status receipt_status not null default 'draft',
  catatan text,
  confirmed_at timestamptz, confirmed_by uuid,
  batal_alasan text, batal_at timestamptz, batal_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table goods_receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references goods_receipts(id),
  po_item_id uuid references purchase_order_items(id),
  product_id uuid not null references products(id),
  nomor_batch text not null,
  tgl_produksi date,
  tgl_kedaluwarsa date not null,
  suhu_terima_c numeric(4,1),
  kondisi_kemasan kondisi_kemasan not null default 'baik',
  location_id uuid not null references locations(id),
  qty_diterima_dasar integer not null check (qty_diterima_dasar >= 0),
  qty_ditolak_dasar integer not null default 0 check (qty_ditolak_dasar >= 0),
  berat_karton_gram integer[], -- hanya catch_weight: berat tiap karton yang DITERIMA
  catatan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  check (qty_ditolak_dasar <= qty_diterima_dasar));
create index on goods_receipt_items (receipt_id);

create table batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  supplier_id uuid references suppliers(id),
  receipt_item_id uuid references goods_receipt_items(id),
  nomor_batch text not null,
  tgl_produksi date,
  tgl_kedaluwarsa date not null,
  suhu_terima_c numeric(4,1),
  status batch_status not null default 'aktif',
  catatan_terima text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on batches (product_id, tgl_kedaluwarsa);
alter table batch_costs add foreign key (batch_id) references batches(id);

create table batch_cartons (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references batches(id),
  location_id uuid not null references locations(id),
  berat_gram integer not null check (berat_gram > 0),
  status carton_status not null default 'tersedia',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on batch_cartons (batch_id, status);

-- Ledger: hanya INSERT. Saldo adalah hasil hitung.
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references batches(id),
  location_id uuid not null references locations(id),
  jenis movement_type not null,
  qty_dasar integer not null,
  berat_gram integer not null default 0,
  ref_type text, ref_id uuid, catatan text,
  created_at timestamptz not null default now(),
  created_by uuid,
  check (qty_dasar <> 0 or berat_gram <> 0));
create index on stock_movements (batch_id);
create index on stock_movements (location_id);
create index on stock_movements (ref_type, ref_id);
create trigger stock_movements_immutable before update or delete on stock_movements for each row execute function forbid_change();
create function forbid_truncate() returns trigger language plpgsql as $$ begin raise exception 'TRUNCATE ditolak pada %', tg_table_name; end $$;
create trigger stock_movements_notruncate before truncate on stock_movements for each statement execute function forbid_truncate();
create trigger stock_movements_cby before insert on stock_movements for each row execute function set_created_by();

select attach_standard_triggers(t) from unnest(array['purchase_orders','purchase_order_items','goods_receipts','goods_receipt_items','batches','batch_cartons']::regclass[]) t;

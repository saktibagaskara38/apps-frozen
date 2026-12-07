-- 0004: penjualan, pembayaran, retur, biaya, pengingat
create table sales_orders (
  id uuid primary key default gen_random_uuid(),
  nomor text unique,
  customer_id uuid not null references customers(id),
  sales_user_id uuid references auth.users(id),
  tgl date not null default current_date,
  status order_status not null default 'draft',
  flag_kredit boolean not null default false,
  alasan_flag text,
  disetujui_oleh uuid, disetujui_at timestamptz,
  catatan text,
  batal_alasan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on sales_orders (customer_id, tgl);

create table sales_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references sales_orders(id),
  product_id uuid not null references products(id),
  qty_dasar integer not null check (qty_dasar > 0), -- catch_weight: jumlah karton
  pricing_unit pricing_unit_t not null,
  harga_satuan bigint not null check (harga_satuan >= 0), -- dikunci saat order dibuat
  estimasi_berat_gram integer check (estimasi_berat_gram > 0),
  catatan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on sales_order_items (order_id);

create table delivery_notes (
  id uuid primary key default gen_random_uuid(),
  nomor text not null unique,
  order_id uuid not null references sales_orders(id),
  customer_id uuid not null references customers(id),
  tgl date not null,
  status doc_status not null default 'aktif',
  batal_alasan text, batal_at timestamptz, batal_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table picks (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references sales_order_items(id),
  delivery_note_id uuid not null references delivery_notes(id),
  batch_id uuid not null references batches(id),
  carton_id uuid references batch_cartons(id),
  location_id uuid not null references locations(id),
  qty_dasar integer not null check (qty_dasar > 0),
  berat_gram integer not null default 0, -- berat aktual hasil timbang
  alasan_ganti_batch text,
  batal boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on picks (order_item_id);
create index on picks (delivery_note_id);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  nomor text not null unique,
  customer_id uuid not null references customers(id),
  sales_user_id uuid,
  order_id uuid references sales_orders(id),
  delivery_note_id uuid references delivery_notes(id),
  tgl date not null,
  jatuh_tempo date not null,
  subtotal bigint not null,
  dpp bigint not null default 0,
  ppn bigint not null default 0,
  total bigint not null,
  is_pkp boolean not null default false,
  status invoice_status not null default 'terbit',
  catatan text,
  batal_alasan text, batal_at timestamptz, batal_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on invoices (customer_id, status, jatuh_tempo);
create unique index invoices_one_per_dn on invoices (delivery_note_id) where status <> 'batal';

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id),
  pick_id uuid references picks(id),
  product_id uuid not null references products(id),
  deskripsi text not null,
  nomor_batch text,
  qty_dasar integer not null,
  berat_gram integer not null default 0,
  pricing_unit pricing_unit_t not null,
  harga_satuan bigint not null,
  jumlah bigint not null,
  created_at timestamptz not null default now(), created_by uuid);
create index on invoice_items (invoice_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  nomor text not null unique,
  customer_id uuid not null references customers(id),
  tgl date not null,
  metode payment_method not null,
  jumlah bigint not null check (jumlah > 0),
  status doc_status not null default 'aktif',
  catatan text, bukti_path text,
  batal_alasan text, batal_at timestamptz, batal_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on payments (customer_id);

create table payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id),
  invoice_id uuid not null references invoices(id),
  jumlah bigint not null check (jumlah > 0),
  created_at timestamptz not null default now(), created_by uuid);
create index on payment_allocations (invoice_id);
create index on payment_allocations (payment_id);

create table sales_returns (
  id uuid primary key default gen_random_uuid(),
  credit_note_nomor text not null unique,
  invoice_id uuid not null references invoices(id),
  customer_id uuid not null references customers(id),
  tgl date not null,
  alasan return_reason not null,
  nilai bigint not null check (nilai >= 0),
  ppn bigint not null default 0,
  total bigint not null check (total >= 0),
  status doc_status not null default 'aktif',
  catatan text,
  batal_alasan text, batal_at timestamptz, batal_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on sales_returns (invoice_id);

create table sales_return_items (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references sales_returns(id),
  invoice_item_id uuid not null references invoice_items(id),
  qty_dasar integer not null check (qty_dasar > 0),
  berat_gram integer not null default 0,
  nasib return_fate not null,
  nilai bigint not null check (nilai >= 0),
  created_at timestamptz not null default now(), created_by uuid);
create index on sales_return_items (return_id);
create index on sales_return_items (invoice_item_id);

create table expense_categories (
  id uuid primary key default gen_random_uuid(), nama text not null unique, aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references expense_categories(id),
  tgl date not null,
  jumlah bigint not null check (jumlah > 0),
  catatan text, bukti_path text,
  status doc_status not null default 'aktif',
  batal_alasan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on expenses (tgl);

create table message_templates (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique, nama text not null, isi text not null,
  aktif boolean not null default true, urutan integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);

create table payment_reminders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  invoice_id uuid references invoices(id),
  template_id uuid references message_templates(id),
  isi_final text not null,
  dikonfirmasi_terkirim_at timestamptz not null default now(),
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(), created_by uuid);
create index on payment_reminders (customer_id, dikonfirmasi_terkirim_at desc);


-- ===== Perlindungan dokumen =====
create function forbid_delete() returns trigger language plpgsql as $$
begin raise exception 'Dokumen tidak boleh dihapus. Batalkan dengan alasan atau koreksi dengan credit note.' using errcode = '42501'; end $$;

-- Dokumen terbit: hanya kolom status/pembatalan yang boleh berubah
create function guard_issued_document() returns trigger language plpgsql as $$
declare v_old jsonb := to_jsonb(old); v_new jsonb := to_jsonb(new); k text;
begin
  if old.status::text in ('draft') then return new; end if;
  for k in select key from jsonb_each(v_new) loop
    if k not in ('status','batal_alasan','batal_at','batal_by','updated_at') and v_old->k is distinct from v_new->k then
      raise exception 'Isi dokumen yang sudah terbit tidak bisa diubah (kolom %). Batalkan dengan alasan atau buat credit note.', k using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;

create function forbid_update() returns trigger language plpgsql as $$
begin raise exception 'Baris % tidak boleh diubah. Batalkan dokumen induknya.', tg_table_name using errcode = '42501'; end $$;

do $$ declare t text; begin
  foreach t in array array['invoices','invoice_items','delivery_notes','payments','payment_allocations','sales_returns','sales_return_items','picks','goods_receipts','goods_receipt_items','batches','payment_reminders'] loop
    execute format('create trigger %I before delete on %I for each row execute function forbid_delete()', t || '_nodel', t);
  end loop;
  foreach t in array array['invoices','delivery_notes','payments','sales_returns'] loop
    execute format('create trigger %I before update on %I for each row execute function guard_issued_document()', t || '_guard', t);
  end loop;
  foreach t in array array['invoice_items','payment_allocations','sales_return_items'] loop
    execute format('create trigger %I before update on %I for each row execute function forbid_update()', t || '_noupd', t);
  end loop;
end $$;

-- Item dokumen draft: hanya boleh diubah saat induknya masih draft
create function guard_child_edit() returns trigger language plpgsql as $$
declare v_status text; r record := coalesce(new, old);
begin
  if tg_table_name = 'purchase_order_items' then select status::text into v_status from purchase_orders where id = r.po_id;
  elsif tg_table_name = 'goods_receipt_items' then select status::text into v_status from goods_receipts where id = r.receipt_id;
  elsif tg_table_name = 'sales_order_items' then select status::text into v_status from sales_orders where id = r.order_id;
  end if;
  if v_status is distinct from 'draft' and current_user in ('authenticated','anon') then
    raise exception 'Isi dokumen yang sudah diproses tidak bisa diubah. Batalkan atau buat dokumen koreksi.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger poi_guard before insert or update or delete on purchase_order_items for each row execute function guard_child_edit();
create trigger gri_guard before insert or update or delete on goods_receipt_items for each row execute function guard_child_edit();
create trigger soi_guard before insert or update or delete on sales_order_items for each row execute function guard_child_edit();

select attach_standard_triggers(t) from unnest(array['sales_orders','sales_order_items','delivery_notes','picks','invoices','payments','sales_returns','expense_categories','expenses','message_templates']::regclass[]) t;

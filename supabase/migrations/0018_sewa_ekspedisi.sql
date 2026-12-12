-- 0018: sewa cold storage dan ekspedisi (jasa).
-- Tagihan jasa adalah faktur tanpa item (invoices.jenis_jasa), jadi ikut piutang, pembayaran, dan pengingat.
-- Tanpa PPN. Pendapatan jasa dilaporkan lewat v_service_profit, terpisah dari penjualan barang.
alter table invoices add column jenis_jasa text check (jenis_jasa in ('sewa','ekspedisi'));

create or replace function forbid_item_saldo_awal() returns trigger language plpgsql as $$
begin
  if exists (select 1 from invoices where id = new.invoice_id and (saldo_awal or jenis_jasa is not null)) then
    raise exception 'Faktur saldo awal atau jasa tidak boleh memiliki item';
  end if;
  return new;
end $$;

-- ===== Kontrak sewa storage: bagian tetap per bulan + bagian volume (campuran) =====
create table storage_contracts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  nama text not null check (char_length(btrim(nama)) between 2 and 80),
  tarif_tetap bigint not null default 0 check (tarif_tetap >= 0),
  satuan text not null default 'kg' check (satuan in ('kg','karton','pallet','m3')),
  tarif_per_satuan bigint not null default 0 check (tarif_per_satuan >= 0),
  aktif boolean not null default true,
  catatan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  check (tarif_tetap > 0 or tarif_per_satuan > 0));
create index on storage_contracts (customer_id);
select attach_standard_triggers('storage_contracts');

create table storage_bills (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references storage_contracts(id),
  periode date not null check (periode = date_trunc('month', periode)::date),
  qty numeric(12,2) not null default 0 check (qty >= 0),
  jumlah_tetap bigint not null,
  jumlah_volume bigint not null,
  total bigint not null check (total > 0),
  invoice_id uuid not null unique references invoices(id),
  created_at timestamptz not null default now(), created_by uuid);
create index on storage_bills (contract_id, periode);
select attach_standard_triggers('storage_bills');

-- ===== Trip ekspedisi =====
create table transport_trips (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  tgl date not null,
  asal text, tujuan text,
  vehicle_id uuid references vehicles(id),
  sopir text check (sopir is null or char_length(btrim(sopir)) between 2 and 80),
  tagihan bigint not null check (tagihan > 0),
  uang_jalan bigint not null default 0 check (uang_jalan >= 0),
  bbm bigint not null default 0 check (bbm >= 0),
  fee bigint not null default 0 check (fee >= 0),
  biaya_lain bigint not null default 0 check (biaya_lain >= 0),
  catatan text,
  invoice_id uuid not null unique references invoices(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid);
create index on transport_trips (tgl);
create index on transport_trips (customer_id);
select attach_standard_triggers('transport_trips');

-- Hanya biaya, sopir, kendaraan, dan catatan trip yang boleh diubah setelah faktur terbit
create function guard_trip_update() returns trigger language plpgsql as $$
begin
  if new.customer_id <> old.customer_id or new.tgl <> old.tgl or new.tagihan <> old.tagihan or new.invoice_id <> old.invoice_id then
    raise exception 'Pelanggan, tanggal, dan tagihan trip tidak bisa diubah. Batalkan fakturnya lalu buat trip baru.';
  end if;
  return new;
end $$;
create trigger transport_trips_guard before update on transport_trips for each row execute function guard_trip_update();

-- ===== RPC =====
create function terbit_tagihan_sewa(p_contract uuid, p_periode date, p_qty numeric default 0, p_jatuh_tempo date default null, p_catatan text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare k storage_contracts; c customers; v_per date := date_trunc('month', p_periode)::date; v_vol bigint; v_tot bigint; v_inv uuid; v_bill uuid; v_tgl date := today_local();
begin
  perform require_role('owner','admin','keuangan');
  select * into k from storage_contracts where id = p_contract for update;
  if not found then raise exception 'Kontrak sewa tidak ditemukan'; end if;
  if not k.aktif then raise exception 'Kontrak sewa tidak aktif'; end if;
  if p_periode is null then raise exception 'Periode wajib diisi'; end if;
  if p_qty is null or p_qty < 0 then raise exception 'Volume tidak boleh negatif'; end if;
  if k.tarif_per_satuan > 0 and p_qty = 0 and k.tarif_tetap = 0 then raise exception 'Isi volume sewa bulan ini'; end if;
  if exists (select 1 from storage_bills b join invoices i on i.id = b.invoice_id where b.contract_id = k.id and b.periode = v_per and i.status <> 'batal')
    then raise exception 'Periode ini sudah ditagih. Batalkan fakturnya lebih dulu bila perlu ditagih ulang.'; end if;
  select * into c from customers where id = k.customer_id;
  v_vol := round(p_qty * k.tarif_per_satuan)::bigint;
  v_tot := k.tarif_tetap + v_vol;
  if v_tot <= 0 then raise exception 'Total tagihan harus lebih dari 0'; end if;
  insert into invoices (nomor, customer_id, sales_user_id, tgl, jatuh_tempo, subtotal, dpp, ppn, total, is_pkp, status, catatan, jenis_jasa)
    values (next_document_number('faktur'), k.customer_id, c.sales_user_id, v_tgl, coalesce(p_jatuh_tempo, v_tgl + c.tempo_hari), v_tot, 0, 0, v_tot, false, 'terbit',
      coalesce(nullif(btrim(p_catatan), ''), 'Sewa ' || k.nama || ' periode ' || to_char(v_per, 'YYYY-MM')), 'sewa')
    returning id into v_inv;
  insert into storage_bills (contract_id, periode, qty, jumlah_tetap, jumlah_volume, total, invoice_id)
    values (k.id, v_per, p_qty, k.tarif_tetap, v_vol, v_tot, v_inv) returning id into v_bill;
  return v_bill;
end $$;
revoke all on function terbit_tagihan_sewa(uuid, date, numeric, date, text) from public;
grant execute on function terbit_tagihan_sewa(uuid, date, numeric, date, text) to authenticated;

create function catat_trip_ekspedisi(p_customer uuid, p_tgl date, p_asal text, p_tujuan text, p_vehicle uuid, p_sopir text, p_tagihan bigint,
  p_uang_jalan bigint default 0, p_bbm bigint default 0, p_fee bigint default 0, p_biaya_lain bigint default 0, p_jatuh_tempo date default null, p_catatan text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c customers; v_tgl date := coalesce(p_tgl, today_local()); v_inv uuid; v_trip uuid; v_ket text;
begin
  perform require_role('owner','admin','keuangan');
  select * into c from customers where id = p_customer;
  if not found then raise exception 'Pelanggan tidak ditemukan'; end if;
  if p_tagihan is null or p_tagihan <= 0 then raise exception 'Tagihan trip harus lebih dari 0'; end if;
  if v_tgl > today_local() then raise exception 'Tanggal trip tidak boleh di masa depan'; end if;
  if p_jatuh_tempo is not null and p_jatuh_tempo < v_tgl then raise exception 'Jatuh tempo tidak boleh sebelum tanggal trip'; end if;
  v_ket := 'Ekspedisi' || coalesce(' ' || nullif(btrim(p_asal), ''), '') || coalesce(' - ' || nullif(btrim(p_tujuan), ''), '') || coalesce('. ' || nullif(btrim(p_catatan), ''), '');
  insert into invoices (nomor, customer_id, sales_user_id, tgl, jatuh_tempo, subtotal, dpp, ppn, total, is_pkp, status, catatan, jenis_jasa)
    values (next_document_number('faktur'), p_customer, c.sales_user_id, v_tgl, coalesce(p_jatuh_tempo, v_tgl + c.tempo_hari), p_tagihan, 0, 0, p_tagihan, false, 'terbit', v_ket, 'ekspedisi')
    returning id into v_inv;
  insert into transport_trips (customer_id, tgl, asal, tujuan, vehicle_id, sopir, tagihan, uang_jalan, bbm, fee, biaya_lain, catatan, invoice_id)
    values (p_customer, v_tgl, nullif(btrim(p_asal), ''), nullif(btrim(p_tujuan), ''), p_vehicle, nullif(btrim(p_sopir), ''), p_tagihan,
      coalesce(p_uang_jalan, 0), coalesce(p_bbm, 0), coalesce(p_fee, 0), coalesce(p_biaya_lain, 0), nullif(btrim(p_catatan), ''), v_inv)
    returning id into v_trip;
  return v_trip;
end $$;
revoke all on function catat_trip_ekspedisi(uuid, date, text, text, uuid, text, bigint, bigint, bigint, bigint, bigint, date, text) from public;
grant execute on function catat_trip_ekspedisi(uuid, date, text, text, uuid, text, bigint, bigint, bigint, bigint, bigint, date, text) to authenticated;

-- ===== Pendapatan jasa (hanya owner/admin/keuangan) =====
create view v_service_profit as
select 'sewa'::text as jenis, i.tgl, i.id as invoice_id, i.customer_id, i.total::bigint as pendapatan, 0::bigint as biaya_langsung
from invoices i where i.jenis_jasa = 'sewa' and i.status in ('terbit','lunas') and auth_role() in ('owner','admin','keuangan')
union all
select 'ekspedisi', i.tgl, i.id, i.customer_id, i.total::bigint, (t.uang_jalan + t.bbm + t.fee + t.biaya_lain)::bigint
from transport_trips t join invoices i on i.id = t.invoice_id
where i.jenis_jasa = 'ekspedisi' and i.status in ('terbit','lunas') and auth_role() in ('owner','admin','keuangan');
grant select on v_service_profit to authenticated;

-- ===== RLS =====
alter table storage_contracts enable row level security;
alter table storage_bills enable row level security;
alter table transport_trips enable row level security;
create policy storage_contracts_sel on storage_contracts for select to authenticated using (has_role('owner','admin','keuangan'));
create policy storage_contracts_mod on storage_contracts for all to authenticated using (has_role('owner','keuangan')) with check (has_role('owner','keuangan'));
create policy storage_bills_sel on storage_bills for select to authenticated using (has_role('owner','admin','keuangan'));
create policy transport_trips_sel on transport_trips for select to authenticated using (has_role('owner','admin','keuangan'));
create policy transport_trips_upd on transport_trips for update to authenticated using (has_role('owner','keuangan')) with check (has_role('owner','keuangan'));
grant select, insert, update, delete on storage_contracts to authenticated;
grant select on storage_bills to authenticated;
grant select, update on transport_trips to authenticated;

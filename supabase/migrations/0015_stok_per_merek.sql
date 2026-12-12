-- 0015: stok per merek. Merek ikut di PO, penerimaan, order, dan batch; picking hanya mengambil batch bermerek sama dengan pesanan.
-- HPP rata-rata tetap per produk (bukan per merek).

-- 1) Kolom merek. Data lama (bila ada) diberi merek pertama produknya (urut nama), atau "Tanpa merek".
alter table batches add column brand_id uuid references brands(id);
alter table purchase_order_items add column brand_id uuid references brands(id);
alter table goods_receipt_items add column brand_id uuid references brands(id);
alter table sales_order_items add column brand_id uuid references brands(id);

insert into brands (nama) select 'Tanpa merek' on conflict (nama) do nothing;
insert into product_brands (product_id, brand_id)
select p.id, b.id from products p cross join brands b
where b.nama = 'Tanpa merek' and not exists (select 1 from product_brands x where x.product_id = p.id)
on conflict do nothing;

do $$
declare t text;
begin
  set local session_replication_role = replica; -- lewati pengaman dokumen terbit dan audit untuk pengisian data lama
  foreach t in array array['batches','purchase_order_items','goods_receipt_items','sales_order_items'] loop
    execute format($f$update %I x set brand_id = (select pb.brand_id from product_brands pb join brands b on b.id = pb.brand_id
                      where pb.product_id = x.product_id order by b.nama limit 1) where x.brand_id is null$f$, t);
    execute format('alter table %I alter column brand_id set not null', t);
    execute format('create index on %I (brand_id)', t);
  end loop;
end $$;
create index on batches (product_id, brand_id, tgl_kedaluwarsa);

-- 2) Merek diisi otomatis bila produk hanya punya satu merek; bila lebih dari satu, wajib dipilih. Merek harus terdaftar pada produknya.
create function isi_cek_merek() returns trigger language plpgsql security definer set search_path = public as $$
declare v_n integer; v_b uuid;
begin
  if new.brand_id is null then
    select count(*), (array_agg(brand_id))[1] into v_n, v_b from product_brands where product_id = new.product_id;
    if v_n = 0 then raise exception 'Produk ini belum punya merek. Tambahkan merek di data produk lebih dulu'; end if;
    if v_n > 1 then raise exception 'Pilih merek untuk produk ini'; end if;
    new.brand_id := v_b;
  elsif not exists (select 1 from product_brands where product_id = new.product_id and brand_id = new.brand_id) then
    raise exception 'Merek tidak terdaftar pada produk ini';
  end if;
  return new;
end $$;
create trigger batches_merek before insert or update of product_id, brand_id on batches for each row execute function isi_cek_merek();
create trigger poi_merek before insert or update of product_id, brand_id on purchase_order_items for each row execute function isi_cek_merek();
create trigger gri_merek before insert or update of product_id, brand_id on goods_receipt_items for each row execute function isi_cek_merek();
create trigger soi_merek before insert or update of product_id, brand_id on sales_order_items for each row execute function isi_cek_merek();

-- Merek yang sudah dipakai stok atau transaksi tidak boleh dilepas dari produknya.
create function jaga_lepas_merek() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from batches where product_id = old.product_id and brand_id = old.brand_id)
     or exists (select 1 from purchase_order_items where product_id = old.product_id and brand_id = old.brand_id)
     or exists (select 1 from goods_receipt_items where product_id = old.product_id and brand_id = old.brand_id)
     or exists (select 1 from sales_order_items where product_id = old.product_id and brand_id = old.brand_id) then
    raise exception 'Merek ini sudah dipakai di stok atau transaksi produk tersebut, tidak bisa dilepas. Nonaktifkan merek bila tidak dipakai lagi';
  end if;
  return old;
end $$;
create trigger product_brands_jaga before delete on product_brands for each row execute function jaga_lepas_merek();

-- 3) Tampilan stok: tambahkan merek ke saldo per batch, dan ringkasan per produk + merek.
create or replace view v_stock_balance with (security_invoker = true) as
with cfg as (select ambang_umur_kuning_hari k, ambang_umur_merah_hari r from settings limit 1),
agg as (
  select m.batch_id, m.location_id, sum(m.qty_dasar)::bigint saldo_dasar, sum(m.berat_gram)::bigint saldo_berat_gram
  from stock_movements m group by m.batch_id, m.location_id having sum(m.qty_dasar) <> 0 or sum(m.berat_gram) <> 0)
select a.batch_id, b.product_id, p.sku, p.nama as produk, p.tracking, b.nomor_batch, b.tgl_kedaluwarsa,
  a.location_id, l.kode as lokasi, l.tipe as lokasi_tipe, b.status as batch_status,
  a.saldo_dasar, a.saldo_berat_gram,
  (b.tgl_kedaluwarsa - today_local()) as sisa_hari,
  case when b.tgl_kedaluwarsa < today_local() then 'kedaluwarsa'
       when (b.tgl_kedaluwarsa - today_local()) <= cfg.r then 'merah'
       when (b.tgl_kedaluwarsa - today_local()) <= cfg.k then 'kuning' else 'aman' end as level_umur,
  (b.status = 'aktif' and l.tipe = 'normal' and b.tgl_kedaluwarsa >= today_local()) as dapat_dijual,
  b.brand_id, br.nama as merek
from agg a join batches b on b.id = a.batch_id join products p on p.id = b.product_id join locations l on l.id = a.location_id
  join brands br on br.id = b.brand_id cross join cfg;

create view v_stock_brand with (security_invoker = true) as
select pb.product_id, pb.brand_id, br.nama as merek, br.aktif as merek_aktif,
  coalesce(sum(v.saldo_dasar), 0)::bigint as saldo_dasar,
  coalesce(sum(v.saldo_berat_gram), 0)::bigint as saldo_berat_gram,
  coalesce(sum(v.saldo_dasar) filter (where v.dapat_dijual), 0)::bigint as saldo_dapat_dijual,
  coalesce(sum(v.saldo_berat_gram) filter (where v.dapat_dijual), 0)::bigint as berat_dapat_dijual_gram
from product_brands pb join brands br on br.id = pb.brand_id
left join v_stock_balance v on v.product_id = pb.product_id and v.brand_id = pb.brand_id
group by pb.product_id, pb.brand_id, br.nama, br.aktif;
grant select on v_stock_brand to authenticated;

-- 4) Terima barang: batch mewarisi merek dari baris penerimaan.
create or replace function confirm_goods_receipt(p_receipt_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare
  r goods_receipts; s settings; it goods_receipt_items; prod products; v_batch uuid;
  v_acc integer; v_berat bigint; v_nilai bigint; v_total_nilai bigint := 0; v_ongkos bigint; v_share bigint;
  v_unit_in bigint; v_hpp_in bigint; v_old_units bigint; v_old_hpp bigint; v_new_hpp bigint; v_tagihan bigint := 0;
  v_catatan text; v_loc location_type;
begin
  perform require_role('owner','admin','gudang');
  select * into r from goods_receipts where id = p_receipt_id for update;
  if not found then raise exception 'Penerimaan tidak ditemukan'; end if;
  if r.status <> 'draft' then raise exception 'Penerimaan % sudah dikonfirmasi atau dibatalkan', r.nomor; end if;
  if not exists (select 1 from goods_receipt_items where receipt_id = p_receipt_id) then raise exception 'Penerimaan belum punya barang'; end if;
  select * into s from settings limit 1;

  for it in select * from goods_receipt_items where receipt_id = p_receipt_id loop
    select * into prod from products where id = it.product_id;
    v_acc := it.qty_diterima_dasar - it.qty_ditolak_dasar;
    if v_acc = 0 then continue; end if;
    if receipt_item_price(it.id) is null then raise exception 'Harga beli % belum diisi. Isi harga beli lebih dulu (admin atau owner).', prod.nama; end if;
    if prod.tracking = 'catch_weight' and coalesce(cardinality(it.berat_karton_gram), 0) <> v_acc then
      raise exception 'Berat karton % harus diisi untuk tiap karton (% karton diterima)', prod.nama, v_acc; end if;
    if prod.tracking = 'catch_weight' and exists (select 1 from unnest(it.berat_karton_gram) x where x <= 0) then
      raise exception 'Berat karton % harus lebih dari 0', prod.nama; end if;
    if btrim(it.nomor_batch) = '' then raise exception 'Nomor batch % wajib diisi', prod.nama; end if;
    if it.tgl_kedaluwarsa < today_local() then raise exception 'Barang % sudah kedaluwarsa, tidak bisa diterima', prod.nama; end if;
    select tipe into v_loc from locations where id = it.location_id;
    if v_loc <> 'normal' then raise exception 'Lokasi penerimaan % harus lokasi biasa, bukan karantina', prod.nama; end if;
    v_total_nilai := v_total_nilai + receipt_item_nilai(it.id);
  end loop;

  select coalesce(biaya_angkut, 0) into v_ongkos from line_costs where ref_type = 'receipt' and ref_id = p_receipt_id;
  v_ongkos := coalesce(v_ongkos, 0);

  for it in select * from goods_receipt_items where receipt_id = p_receipt_id order by created_at, id loop
    select * into prod from products where id = it.product_id;
    v_acc := it.qty_diterima_dasar - it.qty_ditolak_dasar;
    if v_acc = 0 then continue; end if;
    v_berat := case when prod.tracking = 'catch_weight' then (select sum(x) from unnest(it.berat_karton_gram) x) else 0 end;
    v_nilai := receipt_item_nilai(it.id);
    v_share := case when v_total_nilai > 0 then (v_ongkos * v_nilai + v_total_nilai / 2) / v_total_nilai else 0 end;
    v_tagihan := v_tagihan + v_nilai + v_share;

    v_catatan := null;
    if it.suhu_terima_c is not null and it.suhu_terima_c > s.suhu_maks_terima_c then
      v_catatan := format('Suhu terima %s C di atas batas %s C', it.suhu_terima_c, s.suhu_maks_terima_c); end if;
    if it.kondisi_kemasan = 'rusak' then v_catatan := concat_ws('; ', v_catatan, 'Kemasan rusak'); end if;

    insert into batches (product_id, brand_id, supplier_id, receipt_item_id, nomor_batch, tgl_produksi, tgl_kedaluwarsa, suhu_terima_c, catatan_terima)
    values (it.product_id, it.brand_id, r.supplier_id, it.id, it.nomor_batch, it.tgl_produksi, it.tgl_kedaluwarsa, it.suhu_terima_c, v_catatan)
    returning id into v_batch;

    -- HPP rata-rata bergerak: stok lama dihitung SEBELUM mutasi masuk
    v_unit_in := case when prod.tracking = 'catch_weight' then v_berat else v_acc end;
    v_hpp_in := case when prod.tracking = 'catch_weight'
      then ((v_nilai + v_share) * 1000 + v_berat / 2) / v_berat
      else (v_nilai + v_share + v_acc / 2) / v_acc end;
    select coalesce(sum(case when prod.tracking = 'catch_weight' then m.berat_gram else m.qty_dasar end), 0) into v_old_units
      from stock_movements m join batches b on b.id = m.batch_id where b.product_id = it.product_id;
    select hpp_per_unit into v_old_hpp from product_costs where product_id = it.product_id;
    v_new_hpp := case when v_old_units <= 0 or v_old_hpp is null then v_hpp_in
      else (v_old_units * v_old_hpp + v_unit_in * v_hpp_in + (v_old_units + v_unit_in) / 2) / (v_old_units + v_unit_in) end;
    insert into product_costs (product_id, hpp_per_unit, harga_beli_terakhir) values (it.product_id, v_new_hpp, receipt_item_price(it.id))
      on conflict (product_id) do update set hpp_per_unit = excluded.hpp_per_unit, harga_beli_terakhir = excluded.harga_beli_terakhir, updated_at = now();
    insert into batch_costs (batch_id, hpp_per_unit) values (v_batch, v_hpp_in);

    if prod.tracking = 'catch_weight' then
      insert into batch_cartons (batch_id, location_id, berat_gram) select v_batch, it.location_id, x from unnest(it.berat_karton_gram) x;
    end if;
    insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
    values (v_batch, it.location_id, 'terima', v_acc, v_berat, 'goods_receipt', p_receipt_id, v_catatan);
  end loop;

  insert into line_costs (ref_type, ref_id, hpp_total) values ('receipt', p_receipt_id, v_tagihan)
    on conflict (ref_type, ref_id) do update set hpp_total = excluded.hpp_total;
  update goods_receipts set status = 'terkonfirmasi', confirmed_at = now(), confirmed_by = auth.uid(),
    nomor = coalesce(nomor, next_document_number('penerimaan')) where id = p_receipt_id;
  if r.po_id is not null then perform refresh_po_status(r.po_id); end if;
end $$;

-- 5) Usulan FEFO hanya dari batch bermerek sama dengan baris order.
create or replace function suggest_fefo_picks(p_order_item uuid)
returns table (batch_id uuid, nomor_batch text, tgl_kedaluwarsa date, location_id uuid, carton_id uuid, qty_dasar integer, berat_gram integer, kurang integer)
language plpgsql security definer set search_path = public as $$
declare it sales_order_items; prod products; v_need integer; v_take integer; rec record;
begin
  perform require_role('owner','admin','gudang');
  perform expire_batches();
  select * into it from sales_order_items where id = p_order_item;
  if not found then raise exception 'Baris order tidak ditemukan'; end if;
  select * into prod from products where id = it.product_id;
  v_need := it.qty_dasar - coalesce((select sum(p.qty_dasar) from picks p where p.order_item_id = it.id and not p.batal), 0);
  if prod.tracking = 'catch_weight' then
    for rec in
      select c.id cid, c.batch_id bid, c.location_id lid, c.berat_gram bg, b.nomor_batch nb, b.tgl_kedaluwarsa exp
      from batch_cartons c join batches b on b.id = c.batch_id join locations l on l.id = c.location_id
      where b.product_id = it.product_id and b.brand_id = it.brand_id and c.status = 'tersedia' and b.status = 'aktif' and b.tgl_kedaluwarsa >= today_local() and l.tipe = 'normal'
      order by b.tgl_kedaluwarsa, b.nomor_batch, c.created_at, c.id limit greatest(v_need, 0)
    loop
      batch_id := rec.bid; nomor_batch := rec.nb; tgl_kedaluwarsa := rec.exp; location_id := rec.lid; carton_id := rec.cid;
      qty_dasar := 1; berat_gram := rec.bg; kurang := 0; v_need := v_need - 1; return next;
    end loop;
  else
    for rec in
      select m.batch_id bid, m.location_id lid, sum(m.qty_dasar)::integer q, b.nomor_batch nb, b.tgl_kedaluwarsa exp
      from stock_movements m join batches b on b.id = m.batch_id join locations l on l.id = m.location_id
      where b.product_id = it.product_id and b.brand_id = it.brand_id and b.status = 'aktif' and b.tgl_kedaluwarsa >= today_local() and l.tipe = 'normal'
      group by m.batch_id, m.location_id, b.nomor_batch, b.tgl_kedaluwarsa having sum(m.qty_dasar) > 0
      order by b.tgl_kedaluwarsa, b.nomor_batch, m.location_id
    loop
      exit when v_need <= 0;
      v_take := least(v_need, rec.q);
      batch_id := rec.bid; nomor_batch := rec.nb; tgl_kedaluwarsa := rec.exp; location_id := rec.lid; carton_id := null;
      qty_dasar := v_take; berat_gram := 0; kurang := 0; v_need := v_need - v_take; return next;
    end loop;
  end if;
  if v_need > 0 then
    batch_id := null; nomor_batch := null; tgl_kedaluwarsa := null; location_id := null; carton_id := null;
    qty_dasar := 0; berat_gram := 0; kurang := v_need; return next;
  end if;
end $$;

-- 6) Stok belum tercatat: batch saldo awal dibuat untuk merek pada baris order.
create or replace function record_unrecorded_stock(p_it sales_order_items, p_prod products, p_spec jsonb, p_dn uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare s settings; v_alasan text; v_exp date; v_loc uuid; v_batch uuid; v_nomor text; v_hpp bigint; v_qty integer; v_berat integer; v_carton uuid;
begin
  select * into s from settings limit 1;
  if s.stok_belum_tercatat_sampai is not null and s.stok_belum_tercatat_sampai < today_local() then
    raise exception 'Masa peralihan untuk stok belum tercatat sudah berakhir. Terima barang lewat penerimaan'; end if;
  if p_prod.stok_awal_selesai then
    raise exception 'Stok % sudah dinyatakan tercatat lengkap, tidak bisa memakai stok belum tercatat', p_prod.nama; end if;
  v_alasan := nullif(btrim(coalesce(p_spec->>'alasan', '')), '');
  if v_alasan is null or char_length(v_alasan) < 3 then raise exception 'Alasan stok belum tercatat wajib diisi (minimal 3 karakter)'; end if;
  v_exp := coalesce(nullif(p_spec->>'tgl_kedaluwarsa', '')::date, today_local() + 30);
  if v_exp < today_local() then raise exception 'Perkiraan kedaluwarsa stok belum tercatat tidak boleh sudah lewat'; end if;
  select l.id into v_loc from locations l where l.tipe = 'normal' and l.aktif order by l.created_at, l.kode limit 1;
  if v_loc is null then raise exception 'Belum ada lokasi gudang biasa yang aktif'; end if;
  if p_prod.tracking = 'catch_weight' then
    v_qty := 1; v_berat := (p_spec->>'berat_gram')::integer;
    if v_berat is null or v_berat <= 0 then raise exception 'Berat timbang karton stok belum tercatat harus lebih dari 0'; end if;
  else
    v_qty := (p_spec->>'qty_dasar')::integer; v_berat := 0;
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah stok belum tercatat harus lebih dari 0'; end if;
  end if;
  v_hpp := coalesce((select hpp_per_unit from product_costs where product_id = p_prod.id), 0);
  v_nomor := 'SA-' || to_char(today_local(), 'YYMMDD') || '-' || to_char(v_exp, 'YYMMDD');
  select id into v_batch from batches where product_id = p_prod.id and brand_id = p_it.brand_id and asal = 'belum_tercatat' and nomor_batch = v_nomor and status in ('aktif','habis');
  if v_batch is not null then
    update batches set status = 'aktif' where id = v_batch and status = 'habis';
  else
    insert into batches (product_id, brand_id, nomor_batch, tgl_kedaluwarsa, catatan_terima, asal)
      values (p_prod.id, p_it.brand_id, v_nomor, v_exp, 'Stok belum tercatat (saldo awal) saat picking. Biaya perkiraan', 'belum_tercatat') returning id into v_batch;
    insert into batch_costs (batch_id, hpp_per_unit) values (v_batch, v_hpp);
  end if;
  if p_prod.tracking = 'catch_weight' then
    insert into batch_cartons (batch_id, location_id, berat_gram) values (v_batch, v_loc, v_berat) returning id into v_carton;
  end if;
  insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
    values (v_batch, v_loc, 'penyesuaian', v_qty, v_berat, 'delivery_note', p_dn, 'Stok belum tercatat ditemukan saat picking: ' || v_alasan);
  return jsonb_build_object('batch_id', v_batch, 'carton_id', v_carton, 'location_id', v_loc, 'qty_dasar', v_qty, 'berat_gram', v_berat, 'alasan', v_alasan, 'hpp', v_hpp);
end $$;
revoke all on function record_unrecorded_stock(sales_order_items, products, jsonb, uuid) from public, anon, authenticated;

-- 7) Picking: batch harus bermerek sama dengan baris order; pemeriksaan FEFO hanya membandingkan batch semerek.
create or replace function confirm_picks(p_order uuid, p_picks jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare
  o sales_orders; dn uuid; pk jsonb; it sales_order_items; prod products; b batches; c batch_cartons;
  v_qty integer; v_berat integer; v_loc uuid; v_alasan text; v_avail bigint; v_ltipe location_type; v_pick uuid; v_n integer := 0;
  v_earlier record; v_taken bigint;
  v_found boolean; v_spec jsonb; v_nilai bigint; v_tot_found bigint := 0; s settings;
begin
  perform require_role('owner','admin','gudang');
  select * into o from sales_orders where id = p_order for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  if o.status <> 'disetujui' then raise exception 'Order harus berstatus disetujui untuk di-picking (sekarang: %)', o.status; end if;
  if jsonb_typeof(p_picks) <> 'array' or jsonb_array_length(p_picks) = 0 then raise exception 'Daftar pick kosong'; end if;
  perform expire_batches();
  select * into s from settings limit 1;

  insert into delivery_notes (nomor, order_id, customer_id, tgl) values (next_document_number('surat_jalan'), p_order, o.customer_id, today_local()) returning id into dn;

  for pk in select * from jsonb_array_elements(p_picks) loop
    select * into it from sales_order_items where id = (pk->>'order_item_id')::uuid and order_id = p_order;
    if not found then raise exception 'Baris order tidak cocok dengan order ini'; end if;
    select * into prod from products where id = it.product_id;
    v_found := pk ? 'belum_tercatat';
    if v_found then
      v_spec := record_unrecorded_stock(it, prod, pk->'belum_tercatat', dn);
      pk := pk || jsonb_build_object('batch_id', v_spec->>'batch_id', 'carton_id', v_spec->>'carton_id', 'location_id', v_spec->>'location_id',
        'qty_dasar', v_spec->>'qty_dasar', 'berat_gram', v_spec->>'berat_gram', 'alasan_ganti_batch', 'Stok belum tercatat');
    end if;
    b := lock_batch((pk->>'batch_id')::uuid);
    if b.id is null or b.product_id <> it.product_id then raise exception 'Batch tidak cocok dengan produk %', prod.nama; end if;
    if b.brand_id <> it.brand_id then
      raise exception 'Batch % bermerek %, sedangkan pesanan % meminta merek %', b.nomor_batch,
        (select nama from brands where id = b.brand_id), prod.nama, (select nama from brands where id = it.brand_id); end if;
    if b.status <> 'aktif' or b.tgl_kedaluwarsa < today_local() then
      raise exception 'Batch % sudah kedaluwarsa atau tidak aktif, tidak bisa dijual', b.nomor_batch; end if;
    v_alasan := nullif(btrim(coalesce(pk->>'alasan_ganti_batch', '')), '');

    if prod.tracking = 'catch_weight' then
      select * into c from batch_cartons where id = (pk->>'carton_id')::uuid and batch_id = b.id for update;
      if not found then raise exception 'Karton tidak ditemukan pada batch %', b.nomor_batch; end if;
      if c.status <> 'tersedia' then raise exception 'Karton sudah terjual atau dibuang'; end if;
      select tipe into v_ltipe from locations where id = c.location_id;
      if v_ltipe <> 'normal' then raise exception 'Karton berada di karantina'; end if;
      v_qty := 1; v_loc := c.location_id;
      v_berat := coalesce((pk->>'berat_gram')::integer, c.berat_gram);
      if v_berat <= 0 then raise exception 'Berat timbang harus lebih dari 0'; end if;
    else
      v_qty := (pk->>'qty_dasar')::integer;
      if v_qty is null or v_qty <= 0 then raise exception 'Qty pick harus lebih dari 0'; end if;
      c := null; v_berat := 0;
      v_loc := (pk->>'location_id')::uuid;
      if v_loc is null then
        select m.location_id into v_loc from stock_movements m join locations l on l.id = m.location_id
         where m.batch_id = b.id and l.tipe = 'normal' group by m.location_id having sum(m.qty_dasar) >= v_qty order by sum(m.qty_dasar) desc limit 1;
      end if;
      select tipe into v_ltipe from locations where id = v_loc;
      if v_loc is null or v_ltipe <> 'normal' then raise exception 'Stok batch % tidak cukup di lokasi biasa', b.nomor_batch; end if;
      select qty into v_avail from stock_at(b.id, v_loc);
      if v_avail < v_qty then raise exception 'Stok batch % di lokasi ini tinggal % (diminta %)', b.nomor_batch, v_avail, v_qty; end if;
    end if;

    if (select coalesce(sum(qty_dasar),0) from picks where order_item_id = it.id and not batal) + v_qty
       > it.qty_dasar and prod.tracking = 'fixed' then
      raise exception 'Jumlah pick % melebihi pesanan', prod.nama; end if;

    select e.id, e.nomor_batch into v_earlier from batches e
     where e.product_id = b.product_id and e.brand_id = b.brand_id and e.status = 'aktif' and e.tgl_kedaluwarsa >= today_local()
       and (e.tgl_kedaluwarsa, e.nomor_batch) < (b.tgl_kedaluwarsa, b.nomor_batch)
       and (select coalesce(sum(m.qty_dasar),0) from stock_movements m join locations l on l.id = m.location_id where m.batch_id = e.id and l.tipe = 'normal') > 0
     limit 1;
    if not v_found and v_earlier.id is not null and v_alasan is null then
      raise exception 'Batch % lebih dulu kedaluwarsa dan masih ada stok. Isi alasan bila ingin memakai batch %', v_earlier.nomor_batch, b.nomor_batch; end if;

    insert into picks (order_item_id, delivery_note_id, batch_id, carton_id, location_id, qty_dasar, berat_gram, alasan_ganti_batch)
      values (it.id, dn, b.id, c.id, v_loc, v_qty, v_berat, v_alasan) returning id into v_pick;
    if v_found then
      v_nilai := line_total(it.pricing_unit, v_qty, v_berat, pack_factor(it.product_id), it.harga_satuan);
      v_tot_found := v_tot_found + v_nilai;
      if auth_role() = 'gudang' and v_tot_found > s.batas_stok_belum_tercatat_rp then
        raise exception 'Nilai stok belum tercatat pada picking ini melebihi batas (Rp %). Minta admin atau owner yang mengonfirmasi', s.batas_stok_belum_tercatat_rp; end if;
      insert into unrecorded_stock_log (product_id, batch_id, order_item_id, pick_id, delivery_note_id, qty_dasar, berat_gram, nilai_jual, hpp_perkiraan, alasan)
        values (prod.id, b.id, it.id, v_pick, dn, v_qty, v_berat, v_nilai,
          unit_amount(prod, v_qty, v_berat, (v_spec->>'hpp')::bigint), v_spec->>'alasan');
    end if;
    insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id)
      values (b.id, v_loc, 'jual', -v_qty, -v_berat, 'delivery_note', dn);
    if prod.tracking = 'catch_weight' then
      update batch_cartons set status = 'terjual' where id = c.id;
      if c.berat_gram <> v_berat then
        insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
          values (b.id, v_loc, 'penyesuaian', 0, v_berat - c.berat_gram, 'delivery_note', dn, 'Selisih timbang karton');
      end if;
    end if;
    perform refresh_batch_status(b.id);
    v_n := v_n + 1;
  end loop;
  update sales_orders set status = 'dipick' where id = p_order;
  return dn;
end $$;

-- 8) Faktur: deskripsi barang memuat merek yang dikirim.
create or replace function issue_invoice(p_delivery_note uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare dn delivery_notes; o sales_orders; c customers; s settings; inv uuid; pk record; v_sub bigint := 0; v_jml bigint; v_hpp bigint; v_dpp bigint := 0; v_ppn bigint := 0;
  v_item uuid; v_cost products; v_pc bigint; prod products; v_nomor text;
begin
  perform require_role('owner','admin');
  select * into dn from delivery_notes where id = p_delivery_note for update;
  if not found then raise exception 'Surat jalan tidak ditemukan'; end if;
  if dn.status <> 'aktif' then raise exception 'Surat jalan sudah dibatalkan'; end if;
  if exists (select 1 from invoices where delivery_note_id = dn.id and status <> 'batal') then raise exception 'Surat jalan ini sudah punya faktur'; end if;
  select * into o from sales_orders where id = dn.order_id;
  select * into c from customers where id = dn.customer_id;
  select * into s from settings limit 1;

  insert into invoices (nomor, customer_id, sales_user_id, order_id, delivery_note_id, tgl, jatuh_tempo, subtotal, total, is_pkp, status)
    values (next_document_number('faktur'), dn.customer_id, o.sales_user_id, o.id, dn.id, today_local(), today_local() + c.tempo_hari, 0, 0, s.is_pkp, 'draft')
    returning id, nomor into inv, v_nomor;

  for pk in
    select p.*, i.harga_satuan, i.pricing_unit, i.product_id, b.nomor_batch, br.nama as merek from picks p
    join sales_order_items i on i.id = p.order_item_id join batches b on b.id = p.batch_id join brands br on br.id = b.brand_id
    where p.delivery_note_id = dn.id and not p.batal order by p.created_at, p.id
  loop
    select * into prod from products where id = pk.product_id;
    v_jml := line_total(pk.pricing_unit, pk.qty_dasar, pk.berat_gram, pack_factor(pk.product_id), pk.harga_satuan);
    insert into invoice_items (invoice_id, pick_id, product_id, deskripsi, nomor_batch, qty_dasar, berat_gram, pricing_unit, harga_satuan, jumlah)
      values (inv, pk.id, pk.product_id, prod.nama || ' (' || pk.merek || ')', pk.nomor_batch, pk.qty_dasar, pk.berat_gram, pk.pricing_unit, pk.harga_satuan, v_jml) returning id into v_item;
    select hpp_per_unit into v_pc from product_costs where product_id = pk.product_id;
    v_hpp := unit_amount(prod, pk.qty_dasar, pk.berat_gram, coalesce(v_pc, 0));
    insert into line_costs (ref_type, ref_id, hpp_total) values ('invoice_item', v_item, v_hpp);
    v_sub := v_sub + v_jml;
  end loop;
  if v_sub = 0 and not exists (select 1 from picks where delivery_note_id = dn.id and not batal) then raise exception 'Surat jalan tidak punya barang'; end if;

  if s.is_pkp then
    v_dpp := (v_sub * s.dpp_faktor_pembilang * 2 + s.dpp_faktor_penyebut) / (s.dpp_faktor_penyebut * 2);
    v_ppn := (v_dpp * s.tarif_ppn_persen * 2 + 100) / 200;
  end if;
  update invoices set subtotal = v_sub, dpp = v_dpp, ppn = v_ppn, total = v_sub + v_ppn, status = 'terbit' where id = inv;
  update sales_orders set status = 'selesai' where id = o.id;
  return inv;
end $$;

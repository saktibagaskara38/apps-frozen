-- 0012: stok belum tercatat saat picking
-- Barang yang secara fisik ada tetapi belum pernah dicatat (stok awal spreadsheet tidak lengkap) boleh dijual dengan
-- memilih "stok belum tercatat" saat picking. Database membuat batch saldo awal (SA-...) saat itu juga, dengan
-- pengaman: alasan wajib, masa peralihan, penanda per produk, batas nilai untuk gudang, log tak bisa diubah.

alter table settings
  add column batas_stok_belum_tercatat_rp bigint not null default 2000000 check (batas_stok_belum_tercatat_rp >= 0),
  add column stok_belum_tercatat_sampai date; -- kosong = tanpa batas akhir
alter table products add column stok_awal_selesai boolean not null default false; -- true = stok produk ini sudah tercatat lengkap
alter table batches add column asal text not null default 'terima' check (asal in ('terima','belum_tercatat'));

create table unrecorded_stock_log (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  batch_id uuid not null references batches(id),
  order_item_id uuid not null references sales_order_items(id),
  pick_id uuid not null references picks(id),
  delivery_note_id uuid not null references delivery_notes(id),
  qty_dasar integer not null,
  berat_gram integer not null default 0,
  nilai_jual bigint not null,
  hpp_perkiraan bigint not null, -- perkiraan dari HPP rata-rata saat ini; 0 bila produk belum pernah dibeli
  alasan text not null check (char_length(btrim(alasan)) >= 3),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid());
create index on unrecorded_stock_log (created_at);
create index on unrecorded_stock_log (product_id);
create trigger unrecorded_stock_log_immutable before update or delete on unrecorded_stock_log for each row execute function forbid_change();

-- Membuat batch saldo awal + mutasi masuk (+ karton untuk berat variabel). Dipanggil hanya dari confirm_picks.
create function record_unrecorded_stock(p_it sales_order_items, p_prod products, p_spec jsonb, p_dn uuid) returns jsonb language plpgsql security definer set search_path = public as $$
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
  select id into v_batch from batches where product_id = p_prod.id and asal = 'belum_tercatat' and nomor_batch = v_nomor and status in ('aktif','habis');
  if v_batch is not null then
    update batches set status = 'aktif' where id = v_batch and status = 'habis';
  else
    insert into batches (product_id, nomor_batch, tgl_kedaluwarsa, catatan_terima, asal)
      values (p_prod.id, v_nomor, v_exp, 'Stok belum tercatat (saldo awal) saat picking. Biaya perkiraan', 'belum_tercatat') returning id into v_batch;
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

-- confirm_picks: sama seperti 0005, ditambah pilihan 'belum_tercatat' pada tiap pick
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
    -- Stok belum tercatat: batch saldo awal dibuat saat itu juga, lalu di-pick seperti batch biasa
    v_found := pk ? 'belum_tercatat';
    if v_found then
      v_spec := record_unrecorded_stock(it, prod, pk->'belum_tercatat', dn);
      pk := pk || jsonb_build_object('batch_id', v_spec->>'batch_id', 'carton_id', v_spec->>'carton_id', 'location_id', v_spec->>'location_id',
        'qty_dasar', v_spec->>'qty_dasar', 'berat_gram', v_spec->>'berat_gram', 'alasan_ganti_batch', 'Stok belum tercatat');
    end if;
    b := lock_batch((pk->>'batch_id')::uuid);
    if b.id is null or b.product_id <> it.product_id then raise exception 'Batch tidak cocok dengan produk %', prod.nama; end if;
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

    -- Pelanggaran FEFO: ada batch lebih dekat kedaluwarsa yang masih punya stok jual, dan alasan kosong
    select e.id, e.nomor_batch into v_earlier from batches e
     where e.product_id = b.product_id and e.status = 'aktif' and e.tgl_kedaluwarsa >= today_local()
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
      if c.berat_gram <> v_berat then -- selisih timbang: jaga saldo gram batch tetap benar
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

alter table unrecorded_stock_log enable row level security;
create policy unrecorded_stock_log_sel on unrecorded_stock_log for select to authenticated using (has_role('owner','admin','keuangan'));
grant select on unrecorded_stock_log to authenticated;

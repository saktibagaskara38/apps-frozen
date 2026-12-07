-- 0005: fungsi RPC transaksional

-- ===== Bantu =====
-- Saldo faktur tanpa RLS (hanya untuk fungsi internal; tidak diberi hak ke pengguna)
create view v_invoice_balance_internal as
select i.id invoice_id, i.customer_id, i.total,
  i.total - coalesce((select sum(a.jumlah) from payment_allocations a join payments p on p.id = a.payment_id where a.invoice_id = i.id and p.status = 'aktif'), 0)
          - coalesce((select sum(r.total) from sales_returns r where r.invoice_id = i.id and r.status = 'aktif'), 0) as sisa,
  (today_local() - i.jatuh_tempo) as hari_terlambat
from invoices i where i.status in ('terbit','lunas');

create function lock_batch(p_batch uuid) returns batches language plpgsql security definer set search_path = public as $$
declare b batches; begin select * into b from batches where id = p_batch for update; return b; end $$;

create function stock_at(p_batch uuid, p_loc uuid, out qty bigint, out berat bigint) language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty_dasar),0)::bigint, coalesce(sum(berat_gram),0)::bigint from stock_movements where batch_id = p_batch and location_id = p_loc
$$;

create function refresh_batch_status(p_batch uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_q bigint; v_s batch_status;
begin
  select status into v_s from batches where id = p_batch;
  if v_s in ('dibuang') then return; end if;
  select coalesce(sum(qty_dasar),0) into v_q from stock_movements where batch_id = p_batch;
  if v_q <= 0 then update batches set status = 'habis' where id = p_batch and status <> 'habis';
  elsif v_s = 'habis' then update batches set status = 'aktif' where id = p_batch;
  end if;
end $$;

-- Batch lewat tanggal otomatis karantina (dipanggil RPC dan terjadwal)
create function expire_batches() returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update batches b set status = 'karantina'
   where b.status = 'aktif' and b.tgl_kedaluwarsa < today_local();
  get diagnostics n = row_count; return n;
end $$;

create function unit_amount(p_prod products, p_qty bigint, p_berat bigint, p_hpp bigint) returns bigint language sql immutable as $$
  select case when p_prod.tracking = 'catch_weight' then (p_berat * p_hpp + 500) / 1000 else p_qty * p_hpp end
$$;

-- ===== Penerimaan barang =====
create function receipt_item_price(p_item uuid) returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(
    (select harga_per_unit from line_costs where ref_type = 'receipt_item' and ref_id = p_item),
    (select lc.harga_per_unit from goods_receipt_items i join line_costs lc on lc.ref_type = 'po_item' and lc.ref_id = i.po_item_id where i.id = p_item))
$$;

create function receipt_item_nilai(p_item uuid) returns bigint language sql stable security definer set search_path = public as $$
  select case when p.tracking = 'catch_weight'
      then (coalesce((select sum(x) from unnest(i.berat_karton_gram) x), 0)::bigint * receipt_item_price(i.id) + 500) / 1000
      else (i.qty_diterima_dasar - i.qty_ditolak_dasar)::bigint * receipt_item_price(i.id) end
  from goods_receipt_items i join products p on p.id = i.product_id where i.id = p_item
$$;

create function confirm_goods_receipt(p_receipt_id uuid) returns void language plpgsql security definer set search_path = public as $$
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

    insert into batches (product_id, supplier_id, receipt_item_id, nomor_batch, tgl_produksi, tgl_kedaluwarsa, suhu_terima_c, catatan_terima)
    values (it.product_id, r.supplier_id, it.id, it.nomor_batch, it.tgl_produksi, it.tgl_kedaluwarsa, it.suhu_terima_c, v_catatan)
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

create function refresh_po_status(p_po uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_ordered bigint; v_recv bigint;
begin
  select coalesce(sum(qty_pesan_dasar),0) into v_ordered from purchase_order_items where po_id = p_po;
  select coalesce(sum(i.qty_diterima_dasar - i.qty_ditolak_dasar),0) into v_recv
    from goods_receipt_items i join goods_receipts g on g.id = i.receipt_id where g.po_id = p_po and g.status = 'terkonfirmasi';
  update purchase_orders set status = case when v_recv = 0 then 'dipesan'::po_status when v_recv >= v_ordered then 'selesai' else 'sebagian' end
   where id = p_po and status <> 'batal' and status <> 'draft';
end $$;

-- Pesan PO: beri nomor dan ubah status
create function place_purchase_order(p_po uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('owner','admin');
  update purchase_orders set status = 'dipesan', nomor = coalesce(nomor, next_document_number('po')) where id = p_po and status = 'draft';
  if not found then raise exception 'PO tidak ditemukan atau sudah dipesan'; end if;
end $$;

-- Isi harga beli (hanya peran yang berhak melihat harga beli)
create function set_cost(p_ref_type text, p_ref_id uuid, p_harga bigint, p_biaya_angkut bigint default 0) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('owner','admin');
  if p_ref_type not in ('po_item','receipt_item','receipt') then raise exception 'Jenis biaya tidak dikenal'; end if;
  insert into line_costs (ref_type, ref_id, harga_per_unit, biaya_angkut) values (p_ref_type, p_ref_id, p_harga, coalesce(p_biaya_angkut,0))
    on conflict (ref_type, ref_id) do update set harga_per_unit = excluded.harga_per_unit, biaya_angkut = excluded.biaya_angkut;
end $$;

-- ===== Penjualan =====
create function customer_exposure(p_customer uuid, out piutang bigint, out terlambat_maks integer) language sql stable security definer set search_path = public as $$
  select coalesce(sum(sisa) filter (where sisa > 0), 0)::bigint, coalesce(max(hari_terlambat) filter (where sisa > 0), 0)::integer
  from v_invoice_balance_internal where customer_id = p_customer
$$;

-- Kirim order: periksa limit kredit dan tunggakan
create function submit_sales_order(p_order uuid) returns order_status language plpgsql security definer set search_path = public as $$
declare o sales_orders; c customers; s settings; v_total bigint; v_piutang bigint; v_late integer; v_alasan text;
begin
  perform require_role('owner','admin','sales');
  select * into o from sales_orders where id = p_order for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  if auth_role() = 'sales' and o.sales_user_id is distinct from auth.uid() then raise exception 'Order ini bukan milik Anda' using errcode = '42501'; end if;
  if o.status <> 'draft' then raise exception 'Order sudah dikirim'; end if;
  if not exists (select 1 from sales_order_items where order_id = p_order) then raise exception 'Order belum punya barang'; end if;
  select * into c from customers where id = o.customer_id;
  select * into s from settings limit 1;
  select coalesce(sum(case when i.pricing_unit = 'kg' then (coalesce(i.estimasi_berat_gram, 0)::bigint * i.harga_satuan + 500) / 1000
        else line_total(i.pricing_unit, i.qty_dasar, 0, pack_factor(i.product_id), i.harga_satuan) end), 0) into v_total
    from sales_order_items i where i.order_id = p_order;
  select piutang, terlambat_maks into v_piutang, v_late from customer_exposure(o.customer_id);
  if c.limit_kredit > 0 and v_piutang + v_total > c.limit_kredit then v_alasan := format('Piutang %s + order %s melewati limit %s', v_piutang, v_total, c.limit_kredit); end if;
  if v_late > s.ambang_tunggakan_hari then v_alasan := concat_ws('; ', v_alasan, format('Ada faktur terlambat %s hari (batas %s)', v_late, s.ambang_tunggakan_hari)); end if;
  update sales_orders set nomor = coalesce(nomor, next_document_number('order')),
    status = case when v_alasan is null then 'disetujui'::order_status else 'menunggu_persetujuan' end,
    flag_kredit = v_alasan is not null, alasan_flag = v_alasan,
    disetujui_oleh = case when v_alasan is null then auth.uid() end, disetujui_at = case when v_alasan is null then now() end
  where id = p_order returning status into o.status;
  return o.status;
end $$;

create function approve_sales_order(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('owner','admin');
  update sales_orders set status = 'disetujui', disetujui_oleh = auth.uid(), disetujui_at = now()
   where id = p_order and status = 'menunggu_persetujuan';
  if not found then raise exception 'Order tidak menunggu persetujuan'; end if;
end $$;

-- Usulan FEFO. Hasil: batch terdekat kedaluwarsa dulu; baris dengan batch_id null berarti stok kurang.
create function suggest_fefo_picks(p_order_item uuid)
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
      where b.product_id = it.product_id and c.status = 'tersedia' and b.status = 'aktif' and b.tgl_kedaluwarsa >= today_local() and l.tipe = 'normal'
      order by b.tgl_kedaluwarsa, b.nomor_batch, c.created_at, c.id limit greatest(v_need, 0)
    loop
      batch_id := rec.bid; nomor_batch := rec.nb; tgl_kedaluwarsa := rec.exp; location_id := rec.lid; carton_id := rec.cid;
      qty_dasar := 1; berat_gram := rec.bg; kurang := 0; v_need := v_need - 1; return next;
    end loop;
  else
    for rec in
      select m.batch_id bid, m.location_id lid, sum(m.qty_dasar)::integer q, b.nomor_batch nb, b.tgl_kedaluwarsa exp
      from stock_movements m join batches b on b.id = m.batch_id join locations l on l.id = m.location_id
      where b.product_id = it.product_id and b.status = 'aktif' and b.tgl_kedaluwarsa >= today_local() and l.tipe = 'normal'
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

-- Konfirmasi picking. p_picks: [{order_item_id, batch_id, location_id?, carton_id?, qty_dasar, berat_gram?, alasan_ganti_batch?}]
create function confirm_picks(p_order uuid, p_picks jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare
  o sales_orders; dn uuid; pk jsonb; it sales_order_items; prod products; b batches; c batch_cartons;
  v_qty integer; v_berat integer; v_loc uuid; v_alasan text; v_avail bigint; v_ltipe location_type; v_pick uuid; v_n integer := 0;
  v_earlier record; v_taken bigint;
begin
  perform require_role('owner','admin','gudang');
  select * into o from sales_orders where id = p_order for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  if o.status <> 'disetujui' then raise exception 'Order harus berstatus disetujui untuk di-picking (sekarang: %)', o.status; end if;
  if jsonb_typeof(p_picks) <> 'array' or jsonb_array_length(p_picks) = 0 then raise exception 'Daftar pick kosong'; end if;
  perform expire_batches();

  insert into delivery_notes (nomor, order_id, customer_id, tgl) values (next_document_number('surat_jalan'), p_order, o.customer_id, today_local()) returning id into dn;

  for pk in select * from jsonb_array_elements(p_picks) loop
    select * into it from sales_order_items where id = (pk->>'order_item_id')::uuid and order_id = p_order;
    if not found then raise exception 'Baris order tidak cocok dengan order ini'; end if;
    select * into prod from products where id = it.product_id;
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
    if v_earlier.id is not null and v_alasan is null then
      raise exception 'Batch % lebih dulu kedaluwarsa dan masih ada stok. Isi alasan bila ingin memakai batch %', v_earlier.nomor_batch, b.nomor_batch; end if;

    insert into picks (order_item_id, delivery_note_id, batch_id, carton_id, location_id, qty_dasar, berat_gram, alasan_ganti_batch)
      values (it.id, dn, b.id, c.id, v_loc, v_qty, v_berat, v_alasan) returning id into v_pick;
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

-- Terbitkan faktur dari surat jalan: total dari berat aktual untuk catch weight
create function issue_invoice(p_delivery_note uuid) returns uuid language plpgsql security definer set search_path = public as $$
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
    select p.*, i.harga_satuan, i.pricing_unit, i.product_id, b.nomor_batch from picks p
    join sales_order_items i on i.id = p.order_item_id join batches b on b.id = p.batch_id
    where p.delivery_note_id = dn.id and not p.batal order by p.created_at, p.id
  loop
    select * into prod from products where id = pk.product_id;
    v_jml := line_total(pk.pricing_unit, pk.qty_dasar, pk.berat_gram, pack_factor(pk.product_id), pk.harga_satuan);
    insert into invoice_items (invoice_id, pick_id, product_id, deskripsi, nomor_batch, qty_dasar, berat_gram, pricing_unit, harga_satuan, jumlah)
      values (inv, pk.id, pk.product_id, prod.nama, pk.nomor_batch, pk.qty_dasar, pk.berat_gram, pk.pricing_unit, pk.harga_satuan, v_jml) returning id into v_item;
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

-- ===== Pembayaran =====
create function invoice_sisa(p_invoice uuid) returns bigint language sql stable security definer set search_path = public as $$
  select i.total
    - coalesce((select sum(a.jumlah) from payment_allocations a join payments p on p.id = a.payment_id where a.invoice_id = i.id and p.status = 'aktif'), 0)
    - coalesce((select sum(r.total) from sales_returns r where r.invoice_id = i.id and r.status = 'aktif'), 0)
  from invoices i where i.id = p_invoice
$$;

create function refresh_invoice_status(p_invoice uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_sisa bigint; v_st invoice_status;
begin
  select status into v_st from invoices where id = p_invoice;
  if v_st in ('batal','draft') then return; end if;
  v_sisa := invoice_sisa(p_invoice);
  update invoices set status = case when v_sisa <= 0 then 'lunas'::invoice_status else 'terbit' end where id = p_invoice;
end $$;

create function payment_unallocated(p_payment uuid) returns bigint language sql stable security definer set search_path = public as $$
  select p.jumlah - coalesce((select sum(jumlah) from payment_allocations where payment_id = p.id), 0) from payments p where p.id = p_payment
$$;

-- Alokasikan (sisa) pembayaran ke faktur. p_alloc: [{invoice_id, jumlah}]
create function allocate_payment(p_payment uuid, p_alloc jsonb) returns void language plpgsql security definer set search_path = public as $$
declare pay payments; a jsonb; inv invoices; v_amt bigint; v_free bigint;
begin
  perform require_role('owner','admin','keuangan');
  select * into pay from payments where id = p_payment for update;
  if not found then raise exception 'Pembayaran tidak ditemukan'; end if;
  if pay.status <> 'aktif' then raise exception 'Pembayaran sudah dibatalkan'; end if;
  for a in select * from jsonb_array_elements(coalesce(p_alloc, '[]'::jsonb)) loop
    v_amt := (a->>'jumlah')::bigint;
    if v_amt is null or v_amt <= 0 then raise exception 'Jumlah alokasi harus lebih dari 0'; end if;
    select * into inv from invoices where id = (a->>'invoice_id')::uuid for update;
    if not found or inv.customer_id <> pay.customer_id then raise exception 'Faktur tidak ditemukan untuk pelanggan ini'; end if;
    if inv.status not in ('terbit') then raise exception 'Faktur % tidak bisa dibayar (status %)', inv.nomor, inv.status; end if;
    if v_amt > invoice_sisa(inv.id) then raise exception 'Alokasi % melebihi sisa faktur %', v_amt, inv.nomor; end if;
    v_free := payment_unallocated(pay.id);
    if v_amt > v_free then raise exception 'Alokasi melebihi sisa pembayaran (%)', v_free; end if;
    insert into payment_allocations (payment_id, invoice_id, jumlah) values (pay.id, inv.id, v_amt);
    perform refresh_invoice_status(inv.id);
  end loop;
end $$;

create function record_payment(p_customer uuid, p_tgl date, p_metode payment_method, p_jumlah bigint, p_alloc jsonb, p_catatan text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform require_role('owner','admin','keuangan');
  if p_jumlah is null or p_jumlah <= 0 then raise exception 'Jumlah pembayaran harus lebih dari 0'; end if;
  insert into payments (nomor, customer_id, tgl, metode, jumlah, catatan) values (next_document_number('pembayaran'), p_customer, coalesce(p_tgl, today_local()), p_metode, p_jumlah, p_catatan) returning id into v_id;
  perform allocate_payment(v_id, p_alloc);
  return v_id;
end $$;

-- ===== Retur =====
-- p_items: [{invoice_item_id, qty_dasar, berat_gram?, nasib}]
create function create_sales_return(p_invoice uuid, p_alasan return_reason, p_items jsonb, p_catatan text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv invoices; s settings; ret uuid; x jsonb; l jsonb; v_lines jsonb := '[]'::jsonb; ii invoice_items; pk picks; prod products;
  v_qty integer; v_berat integer; v_nasib return_fate; v_nilai bigint; v_sub bigint := 0; v_ppn bigint := 0; v_done bigint; v_done_w bigint;
  v_loc uuid; v_qloc uuid; v_ret_item uuid; v_hpp_total bigint;
begin
  perform require_role('owner','admin','gudang');
  select * into inv from invoices where id = p_invoice for update;
  if not found or inv.status not in ('terbit','lunas') then raise exception 'Faktur tidak ditemukan atau sudah dibatalkan'; end if;
  select * into s from settings limit 1;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Pilih barang yang diretur'; end if;
  select id into v_qloc from locations where tipe = 'karantina' and aktif order by created_at limit 1;
  if v_qloc is null then raise exception 'Belum ada lokasi karantina. Tambahkan di Gudang dan lokasi.'; end if;

  -- Tahap 1: validasi dan hitung nilai tiap baris
  for x in select * from jsonb_array_elements(p_items) loop
    select * into ii from invoice_items where id = (x->>'invoice_item_id')::uuid and invoice_id = inv.id;
    if not found then raise exception 'Barang tidak ada di faktur ini'; end if;
    select * into prod from products where id = ii.product_id;
    v_qty := (x->>'qty_dasar')::integer; v_nasib := (x->>'nasib')::return_fate;
    v_berat := case when prod.tracking = 'catch_weight' then coalesce((x->>'berat_gram')::integer, 0) else 0 end;
    if v_qty is null or v_qty <= 0 or v_nasib is null then raise exception 'Qty dan nasib barang wajib diisi'; end if;
    select coalesce(sum(ri.qty_dasar),0), coalesce(sum(ri.berat_gram),0) into v_done, v_done_w
      from sales_return_items ri join sales_returns r on r.id = ri.return_id where ri.invoice_item_id = ii.id and r.status = 'aktif';
    -- baris yang sama dua kali dalam satu permintaan ikut dihitung
    select v_done + coalesce(sum((e->>'qty_dasar')::integer),0), v_done_w + coalesce(sum(coalesce((e->>'berat_gram')::integer,0)),0) into v_done, v_done_w
      from jsonb_array_elements(v_lines) e where (e->>'ii')::uuid = ii.id;
    if v_qty + v_done > ii.qty_dasar then raise exception 'Qty retur % melebihi yang dikirim (%) untuk %', v_qty + v_done, ii.qty_dasar, ii.deskripsi; end if;
    if prod.tracking = 'catch_weight' then
      if v_berat <= 0 then v_berat := case when v_qty + v_done = ii.qty_dasar then ii.berat_gram - v_done_w else ii.berat_gram * v_qty / ii.qty_dasar end; end if;
      if v_berat + v_done_w > ii.berat_gram then raise exception 'Berat retur melebihi berat terkirim untuk %', ii.deskripsi; end if;
    end if;
    v_nilai := line_total(ii.pricing_unit, v_qty, v_berat, pack_factor(ii.product_id), ii.harga_satuan);
    v_sub := v_sub + v_nilai;
    v_lines := v_lines || jsonb_build_object('ii', ii.id, 'qty_dasar', v_qty, 'berat_gram', v_berat, 'nasib', v_nasib, 'nilai', v_nilai);
  end loop;

  if inv.is_pkp then
    v_ppn := (((v_sub * s.dpp_faktor_pembilang * 2 + s.dpp_faktor_penyebut) / (s.dpp_faktor_penyebut * 2)) * s.tarif_ppn_persen * 2 + 100) / 200;
  end if;
  insert into sales_returns (credit_note_nomor, invoice_id, customer_id, tgl, alasan, nilai, ppn, total, catatan)
    values (next_document_number('credit_note'), inv.id, inv.customer_id, today_local(), p_alasan, v_sub, v_ppn, v_sub + v_ppn, p_catatan) returning id into ret;

  -- Tahap 2: catat baris dan mutasi stok sesuai nasib barang (kembali ke batch asal)
  for l in select * from jsonb_array_elements(v_lines) loop
    select * into ii from invoice_items where id = (l->>'ii')::uuid;
    select * into prod from products where id = ii.product_id;
    select * into pk from picks where id = ii.pick_id;
    v_qty := (l->>'qty_dasar')::integer; v_berat := (l->>'berat_gram')::integer; v_nasib := (l->>'nasib')::return_fate;
    insert into sales_return_items (return_id, invoice_item_id, qty_dasar, berat_gram, nasib, nilai)
      values (ret, ii.id, v_qty, v_berat, v_nasib, (l->>'nilai')::bigint) returning id into v_ret_item;
    select hpp_total into v_hpp_total from line_costs where ref_type = 'invoice_item' and ref_id = ii.id;
    insert into line_costs (ref_type, ref_id, hpp_total) values ('return_item', v_ret_item,
      case when prod.tracking = 'catch_weight' and ii.berat_gram > 0 then (coalesce(v_hpp_total,0) * v_berat + ii.berat_gram / 2) / ii.berat_gram
           else (coalesce(v_hpp_total,0) * v_qty + ii.qty_dasar / 2) / ii.qty_dasar end);
    perform lock_batch(pk.batch_id);
    v_loc := case when v_nasib = 'kembali_stok' then pk.location_id else v_qloc end;
    insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
      values (pk.batch_id, v_loc, 'retur_jual', v_qty, v_berat, 'sales_return', ret, 'Retur: ' || p_alasan::text);
    if v_nasib = 'dibuang' then
      insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
        values (pk.batch_id, v_loc, 'buang', -v_qty, -v_berat, 'sales_return', ret, 'Retur dibuang: ' || p_alasan::text);
    end if;
    if prod.tracking = 'catch_weight' and pk.carton_id is not null then
      update batch_cartons set status = case when v_nasib = 'dibuang' then 'dibuang'::carton_status else 'tersedia' end, location_id = v_loc where id = pk.carton_id;
    end if;
    perform refresh_batch_status(pk.batch_id);
  end loop;
  perform refresh_invoice_status(inv.id);
  return ret;
end $$;

-- ===== Pembatalan =====
create function cancel_document(p_type text, p_id uuid, p_alasan text) returns void language plpgsql security definer set search_path = public as $$
declare d record; m record; v_inv uuid; v_po uuid; v_bad bigint;
begin
  perform require_role('owner','admin');
  if p_alasan is null or length(btrim(p_alasan)) < 3 then raise exception 'Alasan pembatalan wajib diisi'; end if;
  if p_type = 'faktur' then
    select * into d from invoices where id = p_id for update;
    if not found or d.status = 'batal' then raise exception 'Faktur tidak ditemukan atau sudah batal'; end if;
    if exists (select 1 from payment_allocations a join payments p on p.id = a.payment_id where a.invoice_id = p_id and p.status = 'aktif')
      then raise exception 'Faktur sudah ada pembayarannya. Batalkan pembayaran lebih dulu.'; end if;
    if exists (select 1 from sales_returns where invoice_id = p_id and status = 'aktif') then raise exception 'Faktur sudah ada retur. Batalkan retur lebih dulu.'; end if;
    update invoices set status = 'batal', batal_alasan = p_alasan, batal_at = now(), batal_by = auth.uid() where id = p_id;
  elsif p_type = 'surat_jalan' then
    select * into d from delivery_notes where id = p_id for update;
    if not found or d.status = 'batal' then raise exception 'Surat jalan tidak ditemukan atau sudah batal'; end if;
    if exists (select 1 from invoices where delivery_note_id = p_id and status <> 'batal') then raise exception 'Batalkan faktur surat jalan ini lebih dulu.'; end if;
    for m in select * from stock_movements where ref_type = 'delivery_note' and ref_id = p_id and catatan is distinct from 'Pembalikan surat jalan' loop
      insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
        values (m.batch_id, m.location_id, m.jenis, -m.qty_dasar, -m.berat_gram, 'delivery_note', p_id, 'Pembalikan surat jalan');
      perform refresh_batch_status(m.batch_id);
    end loop;
    update batch_cartons set status = 'tersedia' where id in (select carton_id from picks where delivery_note_id = p_id and carton_id is not null);
    update picks set batal = true where delivery_note_id = p_id;
    update delivery_notes set status = 'batal', batal_alasan = p_alasan, batal_at = now(), batal_by = auth.uid() where id = p_id;
    update sales_orders set status = 'disetujui' where id = d.order_id;
  elsif p_type = 'pembayaran' then
    select * into d from payments where id = p_id for update;
    if not found or d.status = 'batal' then raise exception 'Pembayaran tidak ditemukan atau sudah batal'; end if;
    update payments set status = 'batal', batal_alasan = p_alasan, batal_at = now(), batal_by = auth.uid() where id = p_id;
    for v_inv in select invoice_id from payment_allocations where payment_id = p_id loop perform refresh_invoice_status(v_inv); end loop;
  elsif p_type = 'retur' then
    select * into d from sales_returns where id = p_id for update;
    if not found or d.status = 'batal' then raise exception 'Retur tidak ditemukan atau sudah batal'; end if;
    for m in select * from stock_movements where ref_type = 'sales_return' and ref_id = p_id and catatan is distinct from 'Pembalikan retur' loop
      insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
        values (m.batch_id, m.location_id, m.jenis, -m.qty_dasar, -m.berat_gram, 'sales_return', p_id, 'Pembalikan retur');
      perform refresh_batch_status(m.batch_id);
    end loop;
    update batch_cartons bc set status = 'terjual', location_id = x.location_id
      from (select pk.carton_id, pk.location_id from sales_return_items ri join invoice_items ii on ii.id = ri.invoice_item_id join picks pk on pk.id = ii.pick_id where ri.return_id = p_id and pk.carton_id is not null) x
     where bc.id = x.carton_id;
    update sales_returns set status = 'batal', batal_alasan = p_alasan, batal_at = now(), batal_by = auth.uid() where id = p_id;
    perform refresh_invoice_status(d.invoice_id);
  elsif p_type = 'penerimaan' then
    select * into d from goods_receipts where id = p_id for update;
    if not found or d.status <> 'terkonfirmasi' then raise exception 'Penerimaan tidak ditemukan atau belum dikonfirmasi'; end if;
    select count(*) into v_bad from stock_movements m where m.ref_type = 'goods_receipt' and m.ref_id = p_id and m.jenis = 'terima'
      and (select coalesce(sum(qty_dasar),0) from stock_movements x where x.batch_id = m.batch_id) <> m.qty_dasar;
    if v_bad > 0 then raise exception 'Barang dari penerimaan ini sudah dipakai atau dipindah. Tidak bisa dibatalkan, gunakan pembuangan atau retur ke pemasok.'; end if;
    for m in select * from stock_movements where ref_type = 'goods_receipt' and ref_id = p_id and jenis = 'terima' loop
      insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, ref_id, catatan)
        values (m.batch_id, m.location_id, 'retur_beli', -m.qty_dasar, -m.berat_gram, 'goods_receipt', p_id, 'Pembatalan penerimaan');
      update batches set status = 'dibuang' where id = m.batch_id;
      update batch_cartons set status = 'dibuang' where batch_id = m.batch_id;
    end loop;
    update goods_receipts set status = 'batal', batal_alasan = p_alasan, batal_at = now(), batal_by = auth.uid() where id = p_id;
    if d.po_id is not null then perform refresh_po_status(d.po_id); end if;
  else
    raise exception 'Jenis dokumen % tidak dikenal', p_type;
  end if;
end $$;

-- ===== Stok: opname, buang, pindah =====
create function adjust_stock(p_batch uuid, p_location uuid, p_jenis movement_type, p_qty_delta integer, p_carton_ids uuid[], p_alasan text)
returns void language plpgsql security definer set search_path = public as $$
declare b batches; prod products; v_berat integer := 0; v_bal bigint; v_ltipe location_type;
begin
  perform require_role('owner','admin','gudang');
  if p_jenis not in ('penyesuaian','buang') then raise exception 'Jenis harus penyesuaian atau buang'; end if;
  if p_alasan is null or length(btrim(p_alasan)) < 3 then raise exception 'Alasan wajib diisi'; end if;
  if p_qty_delta = 0 then raise exception 'Selisih tidak boleh 0'; end if;
  if p_jenis = 'buang' and p_qty_delta > 0 then raise exception 'Pembuangan harus mengurangi stok'; end if;
  b := lock_batch(p_batch);
  select * into prod from products where id = b.product_id;
  select tipe into v_ltipe from locations where id = p_location;
  if v_ltipe is null then raise exception 'Lokasi tidak ditemukan'; end if;
  if prod.tracking = 'catch_weight' then
    if p_qty_delta > 0 then raise exception 'Penambahan karton berat variabel lewat penerimaan barang'; end if;
    if coalesce(cardinality(p_carton_ids), 0) <> -p_qty_delta then raise exception 'Pilih % karton yang dikurangi', -p_qty_delta; end if;
    select coalesce(sum(berat_gram),0) into v_berat from batch_cartons where id = any(p_carton_ids) and batch_id = p_batch and location_id = p_location and status = 'tersedia';
    if (select count(*) from batch_cartons where id = any(p_carton_ids) and batch_id = p_batch and location_id = p_location and status = 'tersedia') <> -p_qty_delta then
      raise exception 'Karton tidak valid atau sudah tidak tersedia'; end if;
    update batch_cartons set status = 'dibuang' where id = any(p_carton_ids);
    v_berat := -v_berat;
  end if;
  select qty into v_bal from stock_at(p_batch, p_location);
  if v_bal + p_qty_delta < 0 then raise exception 'Stok tidak cukup (saldo %, selisih %)', v_bal, p_qty_delta; end if;
  insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, catatan) values (p_batch, p_location, p_jenis, p_qty_delta, v_berat, 'penyesuaian', p_alasan);
  perform refresh_batch_status(p_batch);
end $$;

create function move_stock(p_batch uuid, p_from uuid, p_to uuid, p_qty integer, p_carton_ids uuid[], p_catatan text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b batches; prod products; v_berat integer := 0; v_bal bigint;
begin
  perform require_role('owner','admin','gudang');
  if p_from = p_to then raise exception 'Lokasi asal dan tujuan sama'; end if;
  if p_qty <= 0 then raise exception 'Qty harus lebih dari 0'; end if;
  b := lock_batch(p_batch);
  select * into prod from products where id = b.product_id;
  if prod.tracking = 'catch_weight' then
    if coalesce(cardinality(p_carton_ids), 0) <> p_qty then raise exception 'Pilih % karton', p_qty; end if;
    select coalesce(sum(berat_gram),0) into v_berat from batch_cartons where id = any(p_carton_ids) and batch_id = p_batch and location_id = p_from and status = 'tersedia';
    if (select count(*) from batch_cartons where id = any(p_carton_ids) and batch_id = p_batch and location_id = p_from and status = 'tersedia') <> p_qty then raise exception 'Karton tidak valid'; end if;
    update batch_cartons set location_id = p_to where id = any(p_carton_ids);
  end if;
  select qty into v_bal from stock_at(p_batch, p_from);
  if v_bal < p_qty then raise exception 'Stok tidak cukup di lokasi asal (saldo %)', v_bal; end if;
  insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, catatan) values (p_batch, p_from, 'pindah', -p_qty, -v_berat, 'pindah', p_catatan);
  insert into stock_movements (batch_id, location_id, jenis, qty_dasar, berat_gram, ref_type, catatan) values (p_batch, p_to, 'pindah', p_qty, v_berat, 'pindah', p_catatan);
end $$;

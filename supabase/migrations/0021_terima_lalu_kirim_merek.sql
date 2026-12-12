-- 0021: terima lalu kirim memakai merek dari baris order, sehingga batch baru bermerek sama dan lolos picking per merek.
-- Barang yang baru datang dari pemasok dan langsung dikirim ke pelanggan (tanpa singgah lama di gudang) dicatat sebagai
-- penerimaan resmi (batch, harga beli, HPP) lalu di-pick untuk order, dalam satu transaksi. Hanya owner/admin karena
-- harga beli harus diisi. p_lines: [{order_item_id, supplier_id, harga_beli, tgl_kedaluwarsa, nomor_batch?,
-- qty_dasar (berat tetap) | berat_gram (satu karton berat variabel)}]. p_picks: pick biasa dari stok yang ada.
create or replace function receive_and_pick(p_order uuid, p_lines jsonb, p_picks jsonb default '[]'::jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare
  o sales_orders; sup record; g record; it sales_order_items; prod products; v_loc uuid; v_rcpt uuid; v_item uuid; v_qty integer;
  v_made jsonb; v_all jsonb := '[]'::jsonb; v_batch uuid; m jsonb; c record; v_alasan constant text := 'Barang baru dari pemasok, langsung dikirim';
begin
  perform require_role('owner','admin');
  select * into o from sales_orders where id = p_order for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  if o.status <> 'disetujui' then raise exception 'Order harus berstatus disetujui (sekarang: %)', o.status; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Tidak ada barang yang diterima'; end if;
  if jsonb_typeof(coalesce(p_picks, '[]'::jsonb)) <> 'array' then raise exception 'Daftar pick tidak valid'; end if;
  select l.id into v_loc from locations l where l.tipe = 'normal' and l.aktif order by l.created_at, l.kode limit 1;
  if v_loc is null then raise exception 'Belum ada lokasi gudang biasa yang aktif'; end if;

  for sup in select distinct (l->>'supplier_id')::uuid as sid from jsonb_array_elements(p_lines) l loop
    if sup.sid is null or not exists (select 1 from suppliers where id = sup.sid) then raise exception 'Pemasok tidak valid'; end if;
    insert into goods_receipts (supplier_id, tgl, catatan)
      values (sup.sid, today_local(), 'Terima lalu langsung kirim untuk order ' || coalesce(o.nomor, '-')) returning id into v_rcpt;
    v_made := '[]'::jsonb;
    for g in
      select oi, nb, exp, harga, sum(q) as q, array_agg(ber) filter (where ber is not null) as ber
      from (select (l->>'order_item_id')::uuid as oi,
                   coalesce(nullif(btrim(l->>'nomor_batch'), ''), 'TK-' || to_char(today_local(), 'YYMMDD')) as nb,
                   (l->>'tgl_kedaluwarsa')::date as exp, (l->>'harga_beli')::bigint as harga,
                   coalesce((l->>'qty_dasar')::integer, 0) as q, (l->>'berat_gram')::integer as ber
            from jsonb_array_elements(p_lines) l where (l->>'supplier_id')::uuid = sup.sid) x
      group by oi, nb, exp, harga
    loop
      select * into it from sales_order_items where id = g.oi and order_id = p_order;
      if not found then raise exception 'Baris order tidak cocok dengan order ini'; end if;
      select * into prod from products where id = it.product_id;
      if g.exp is null then raise exception 'Tanggal kedaluwarsa % wajib diisi', prod.nama; end if;
      if g.harga is null or g.harga <= 0 then raise exception 'Harga beli % wajib diisi', prod.nama; end if;
      if prod.tracking = 'catch_weight' then
        v_qty := coalesce(cardinality(g.ber), 0);
        if v_qty = 0 then raise exception 'Berat karton % wajib diisi', prod.nama; end if;
      else
        v_qty := g.q;
        if v_qty <= 0 then raise exception 'Jumlah terima % harus lebih dari 0', prod.nama; end if;
      end if;
      insert into goods_receipt_items (receipt_id, product_id, brand_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar, berat_karton_gram)
        values (v_rcpt, it.product_id, it.brand_id, g.nb, g.exp, v_loc, v_qty, case when prod.tracking = 'catch_weight' then g.ber end) returning id into v_item;
      perform set_cost('receipt_item', v_item, g.harga);
      v_made := v_made || jsonb_build_object('item', v_item, 'oi', it.id, 'tracking', prod.tracking, 'qty', v_qty);
    end loop;
    perform confirm_goods_receipt(v_rcpt);
    for m in select * from jsonb_array_elements(v_made) loop
      select id into v_batch from batches where receipt_item_id = (m->>'item')::uuid;
      if m->>'tracking' = 'catch_weight' then
        for c in select id, berat_gram from batch_cartons where batch_id = v_batch and status = 'tersedia' order by created_at, id loop
          v_all := v_all || jsonb_build_object('order_item_id', m->>'oi', 'batch_id', v_batch, 'carton_id', c.id, 'berat_gram', c.berat_gram, 'alasan_ganti_batch', v_alasan);
        end loop;
      else
        v_all := v_all || jsonb_build_object('order_item_id', m->>'oi', 'batch_id', v_batch, 'qty_dasar', (m->>'qty')::integer, 'alasan_ganti_batch', v_alasan);
      end if;
    end loop;
  end loop;
  return confirm_picks(p_order, v_all || coalesce(p_picks, '[]'::jsonb));
end $$;
revoke all on function receive_and_pick(uuid, jsonb, jsonb) from public, anon;
grant execute on function receive_and_pick(uuid, jsonb, jsonb) to authenticated;

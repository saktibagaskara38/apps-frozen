-- Uji penanda berat rata-rata pada batch. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
do $$
declare
  u uuid := '00000000-0000-0000-0000-0000000000f2'; p uuid; sup uuid; loc uuid; gr uuid; it uuid; gr2 uuid; it2 uuid;
begin
  insert into auth.users (id, email) values (u,'a7@t');
  insert into profiles (user_id, nama, peran) values (u,'Admin 7','admin');
  select id into loc from locations where tipe = 'normal' order by created_at limit 1;
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI7-AYM','Ayam UJI7','catch_weight','karton','kg') returning id into p;
  insert into brands (nama) values ('Merek UJI07'); insert into product_brands (product_id, brand_id) select id, (select id from brands where nama = 'Merek UJI07') from products where sku like 'UJI7-%';
  insert into suppliers (nama) values ('Pemasok UJI7') returning id into sup;
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into goods_receipts (supplier_id) values (sup) returning id into gr;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar, berat_karton_gram, berat_rata)
    values (gr, p, 'RATA-1', today_local() + 60, loc, 3, array[3334,3333,3333], true) returning id into it;
  perform set_cost('receipt_item', it, 50000);
  perform confirm_goods_receipt(gr);
  insert into goods_receipts (supplier_id) values (sup) returning id into gr2;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar, berat_karton_gram)
    values (gr2, p, 'SATUAN-1', today_local() + 60, loc, 2, array[10200,9800]) returning id into it2;
  perform set_cost('receipt_item', it2, 50000);
  perform confirm_goods_receipt(gr2);

  reset role;
  if not (select berat_rata from batches where nomor_batch = 'RATA-1') then raise exception 'GAGAL: batch berat rata-rata tidak ditandai'; end if;
  if (select catatan_terima from batches where nomor_batch = 'RATA-1') not like '%rata-rata%' then raise exception 'GAGAL: catatan batch tidak menyebut rata-rata'; end if;
  if (select berat_rata from batches where nomor_batch = 'SATUAN-1') then raise exception 'GAGAL: batch timbang satuan salah ditandai'; end if;
  if (select sum(berat_gram) from batch_cartons c join batches b on b.id = c.batch_id where b.nomor_batch = 'RATA-1') <> 10000 then raise exception 'GAGAL: total berat'; end if;
  raise notice 'OK: uji berat total lulus';
end $$;
rollback;

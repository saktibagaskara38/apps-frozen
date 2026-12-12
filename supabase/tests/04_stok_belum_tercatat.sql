-- Uji stok belum tercatat saat picking. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
create schema tst4;
grant usage on schema tst4 to authenticated;
create function tst4.fails(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return false; exception when others then return true; end $$;
create function tst4.ok(p boolean, p_label text) returns void language plpgsql as $$ begin if not coalesce(p, false) then raise exception 'GAGAL: %', p_label; end if; end $$;
create function tst4.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tst4.as_su() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
grant execute on all functions in schema tst4 to authenticated;

do $$
declare
  u_admin uuid := '00000000-0000-0000-0000-0000000000c2'; u_gudang uuid := '00000000-0000-0000-0000-0000000000c3'; u_sales uuid := '00000000-0000-0000-0000-0000000000c4';
  pf uuid; pc uuid; pl uuid; c uuid; o uuid; oi uuid; oc uuid; dn uuid; n int; v_batch uuid; carton uuid; o2 uuid; oi2 uuid;
begin
  insert into auth.users (id, email) values (u_admin,'a4@t'),(u_gudang,'g4@t'),(u_sales,'s4@t');
  insert into profiles (user_id, nama, peran) values (u_admin,'Admin 4','admin'),(u_gudang,'Gudang 4','gudang'),(u_sales,'Sales 4','sales');
  select id into pl from price_lists where nama = 'Agen';
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI4-BKS','Bakso UJI4','fixed','pack','pack') returning id into pf;
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI4-AYM','Ayam UJI4','catch_weight','karton','kg') returning id into pc;
  insert into brands (nama) values ('Merek UJI04'); insert into product_brands (product_id, brand_id) select id, (select id from brands where nama = 'Merek UJI04') from products where sku like 'UJI4-%';
  insert into price_list_items (price_list_id, product_id, harga) values (pl, pf, 100000), (pl, pc, 40000);
  insert into customers (nama, price_list_id, sales_user_id, limit_kredit, tempo_hari) values ('Pelanggan UJI4', pl, u_sales, 0, 7) returning id into c;
  update settings set batas_stok_belum_tercatat_rp = 1000000, stok_belum_tercatat_sampai = null;

  -- Order tanpa stok sama sekali
  perform tst4.as_user(u_sales);
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o, pf, 5, 'pack', 100000) returning id into oi;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, estimasi_berat_gram) values (o, pc, 1, 'kg', 40000, 10000) returning id into oc;
  perform tst4.ok(submit_sales_order(o) = 'disetujui', 'order disetujui');
  perform tst4.as_user(u_gudang);
  perform tst4.ok((select count(*) from suggest_fefo_picks(oi) where batch_id is not null) = 0, 'tidak ada stok tercatat');

  -- Alasan wajib
  perform tst4.ok(tst4.fails(format('select confirm_picks(%L, %L::jsonb)', o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'belum_tercatat', jsonb_build_object('qty_dasar', 5, 'alasan', ''))))), 'alasan kosong ditolak');
  -- Tanpa pengaman terlewat, stok tetap tidak boleh minus untuk pick biasa
  perform tst4.ok(tst4.fails(format('select confirm_picks(%L, %L::jsonb)', o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'batch_id', gen_random_uuid(), 'qty_dasar', 5)))), 'pick batch tak ada ditolak');

  -- Berhasil: 5 pack fixed + 1 karton 10,2 kg catch weight, nilai jual 500.000 + 408.000 = 908.000 (< batas 1.000.000)
  dn := confirm_picks(o, jsonb_build_array(
    jsonb_build_object('order_item_id', oi, 'belum_tercatat', jsonb_build_object('qty_dasar', 5, 'alasan', 'Stok lama belum dicatat')),
    jsonb_build_object('order_item_id', oc, 'belum_tercatat', jsonb_build_object('berat_gram', 10200, 'alasan', 'Karton ditemukan di rak B', 'tgl_kedaluwarsa', to_char(today_local() + 45, 'YYYY-MM-DD')))));
  perform tst4.as_su();
  perform tst4.ok((select count(*) from picks where delivery_note_id = dn) = 2, 'dua pick tersimpan');
  perform tst4.ok((select count(*) from batches where asal = 'belum_tercatat' and product_id in (pf, pc)) = 2, 'dua batch saldo awal dibuat');
  perform tst4.ok((select nomor_batch from batches where product_id = pf and asal = 'belum_tercatat') like 'SA-%', 'nomor batch diawali SA-');
  perform tst4.ok((select tgl_kedaluwarsa from batches where product_id = pf and asal = 'belum_tercatat') = today_local() + 30, 'kedaluwarsa bawaan = 30 hari');
  perform tst4.ok((select tgl_kedaluwarsa from batches where product_id = pc and asal = 'belum_tercatat') = today_local() + 45, 'kedaluwarsa perkiraan dipakai');
  perform tst4.ok((select coalesce(sum(m.qty_dasar), 0) from stock_movements m join batches b on b.id = m.batch_id where b.product_id = pf) = 0, 'stok bersih nol, tidak minus');
  perform tst4.ok((select coalesce(sum(m.berat_gram), 0) from stock_movements m join batches b on b.id = m.batch_id where b.product_id = pc) = 0, 'berat bersih nol');
  perform tst4.ok((select count(*) from unrecorded_stock_log where delivery_note_id = dn) = 2, 'log tercatat');
  perform tst4.ok((select nilai_jual from unrecorded_stock_log where product_id = pf) = 500000, 'nilai jual log pack');
  perform tst4.ok((select nilai_jual from unrecorded_stock_log where product_id = pc) = 408000, 'nilai jual log berat variabel');
  perform tst4.ok((select hpp_perkiraan from unrecorded_stock_log where product_id = pf) = 0, 'tanpa pembelian, perkiraan biaya 0');
  perform tst4.ok(tst4.fails($q$ update unrecorded_stock_log set alasan = 'ubah ubah' $q$), 'log tidak bisa diubah');
  perform tst4.ok((select status from batch_cartons where batch_id = (select id from batches where product_id = pc and asal = 'belum_tercatat')) = 'terjual', 'karton berstatus terjual');

  -- RLS log
  perform tst4.as_user(u_gudang);
  perform tst4.ok((select count(*) from unrecorded_stock_log) = 0, 'gudang tidak melihat log');
  perform tst4.as_user(u_admin);
  perform tst4.ok((select count(*) from unrecorded_stock_log) = 2, 'admin melihat log');
  perform tst4.as_su();

  -- Batas nilai untuk gudang: 15 pack = 1.500.000 > 1.000.000
  perform tst4.as_user(u_sales);
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o2;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o2, pf, 15, 'pack', 100000) returning id into oi2;
  perform submit_sales_order(o2);
  perform tst4.as_user(u_gudang);
  perform tst4.ok(tst4.fails(format('select confirm_picks(%L, %L::jsonb)', o2, jsonb_build_array(jsonb_build_object('order_item_id', oi2, 'belum_tercatat', jsonb_build_object('qty_dasar', 15, 'alasan', 'Stok lama'))))), 'gudang melewati batas nilai ditolak');
  perform tst4.as_su();
  perform tst4.ok((select count(*) from batches where product_id = pf and asal = 'belum_tercatat') = 1, 'penolakan membatalkan pembuatan batch');
  -- Penanda produk tercatat lengkap
  update products set stok_awal_selesai = true where id = pf;
  perform tst4.as_user(u_admin);
  perform tst4.ok(tst4.fails(format('select confirm_picks(%L, %L::jsonb)', o2, jsonb_build_array(jsonb_build_object('order_item_id', oi2, 'belum_tercatat', jsonb_build_object('qty_dasar', 15, 'alasan', 'Stok lama'))))), 'produk tercatat lengkap ditolak');
  perform tst4.as_su();
  update products set stok_awal_selesai = false where id = pf;
  -- Masa peralihan berakhir
  update settings set stok_belum_tercatat_sampai = today_local() - 1;
  perform tst4.as_user(u_admin);
  perform tst4.ok(tst4.fails(format('select confirm_picks(%L, %L::jsonb)', o2, jsonb_build_array(jsonb_build_object('order_item_id', oi2, 'belum_tercatat', jsonb_build_object('qty_dasar', 15, 'alasan', 'Stok lama'))))), 'masa peralihan berakhir ditolak');
  perform tst4.as_su();
  update settings set stok_belum_tercatat_sampai = null;
  -- Admin boleh melewati batas nilai gudang
  perform tst4.as_user(u_admin);
  dn := confirm_picks(o2, jsonb_build_array(jsonb_build_object('order_item_id', oi2, 'belum_tercatat', jsonb_build_object('qty_dasar', 15, 'alasan', 'Stok lama ditemukan'))));
  perform tst4.as_su();
  perform tst4.ok((select count(*) from batches where product_id = pf and asal = 'belum_tercatat') = 1, 'batch SA hari yang sama dipakai ulang');

  raise notice 'OK: uji stok belum tercatat lulus';
end $$;
rollback;

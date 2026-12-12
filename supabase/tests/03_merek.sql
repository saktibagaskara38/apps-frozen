-- Uji stok per merek: batch, usulan FEFO, picking, dan perlindungan data merek. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
create schema tst3;
grant usage on schema tst3 to authenticated;
create function tst3.fails(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return false; exception when others then return true; end $$;
create function tst3.ok(p boolean, p_label text) returns void language plpgsql as $$ begin if not coalesce(p, false) then raise exception 'GAGAL: %', p_label; end if; end $$;
create function tst3.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tst3.as_su() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
grant execute on all functions in schema tst3 to authenticated;

do $$
declare
  u_admin uuid := '00000000-0000-0000-0000-0000000000b1'; u_gudang uuid := '00000000-0000-0000-0000-0000000000b2';
  p uuid; pl uuid; sup uuid; c uuid; loc uuid; ba uuid; bb uuid; gr uuid; n uuid; o uuid; oi uuid; oi_b uuid; dn uuid;
  brA uuid; brB uuid; brC uuid; batchA uuid; batchB uuid; solo uuid; psolo uuid;
begin
  insert into auth.users (id, email) values (u_admin, 'a3@t'), (u_gudang, 'g3@t');
  insert into profiles (user_id, nama, peran) values (u_admin, 'Admin MEREK', 'admin'), (u_gudang, 'Gudang MEREK', 'gudang');
  select id into loc from locations where kode = 'FRZ-A'; select id into pl from price_lists where nama = 'Agen';
  insert into brands (nama) values ('Merek A') returning id into brA;
  insert into brands (nama) values ('Merek B') returning id into brB;
  insert into brands (nama) values ('Merek C') returning id into brC;
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('MRK-1', 'Produk Dua Merek', 'fixed', 'pack', 'pack') returning id into p;
  insert into product_brands (product_id, brand_id) values (p, brA), (p, brB);
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('MRK-2', 'Produk Satu Merek', 'fixed', 'pack', 'pack') returning id into psolo;
  insert into product_brands (product_id, brand_id) values (psolo, brC);
  insert into suppliers (nama) values ('Pemasok MEREK') returning id into sup;
  insert into customers (nama, price_list_id, limit_kredit, tempo_hari) values ('Pelanggan MEREK', pl, 100000000, 14) returning id into c;
  insert into price_list_items (price_list_id, product_id, harga) values (pl, p, 10000), (pl, psolo, 10000);

  -- Merek wajib dipilih bila produk punya lebih dari satu; otomatis bila hanya satu; harus milik produk.
  perform tst3.as_user(u_admin);
  insert into goods_receipts (supplier_id) values (sup) returning id into gr;
  perform tst3.ok(tst3.fails(format('insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar) values (%L, %L, ''X'', today_local()+30, %L, 5)', gr, p, loc)),
    'produk dua merek tanpa pilihan merek ditolak');
  perform tst3.ok(tst3.fails(format('insert into goods_receipt_items (receipt_id, product_id, brand_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar) values (%L, %L, %L, ''X'', today_local()+30, %L, 5)', gr, p, brC, loc)),
    'merek milik produk lain ditolak');
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar)
    values (gr, psolo, 'S-1', today_local() + 30, loc, 5) returning id into solo;
  perform tst3.ok((select brand_id from goods_receipt_items where id = solo) = brC, 'produk satu merek terisi otomatis');
  perform tst3.as_su();

  -- Terima: A 50 pack (kedaluwarsa +40), B 20 pack (kedaluwarsa +10, lebih dulu).
  perform tst3.as_user(u_admin);
  insert into goods_receipts (supplier_id) values (sup) returning id into gr;
  insert into goods_receipt_items (receipt_id, product_id, brand_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar)
    values (gr, p, brA, 'A-1', today_local() + 40, loc, 50) returning id into n;
  perform set_cost('receipt_item', n, 5000);
  insert into goods_receipt_items (receipt_id, product_id, brand_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar)
    values (gr, p, brB, 'B-1', today_local() + 10, loc, 20) returning id into n;
  perform set_cost('receipt_item', n, 5000);
  perform confirm_goods_receipt(gr);
  perform tst3.as_su();
  select id into batchA from batches where nomor_batch = 'A-1'; select id into batchB from batches where nomor_batch = 'B-1';
  perform tst3.ok((select brand_id from batches where id = batchA) = brA and (select brand_id from batches where id = batchB) = brB, 'batch mewarisi merek dari penerimaan');
  perform tst3.ok((select saldo_dasar from v_stock_brand where product_id = p and brand_id = brA) = 50, 'stok merek A = 50');
  perform tst3.ok((select saldo_dasar from v_stock_brand where product_id = p and brand_id = brB) = 20, 'stok merek B = 20');
  perform tst3.ok((select saldo_dasar from v_stock_product where product_id = p) = 70, 'total produk = 70');

  -- Order merek A 30 pack: usulan FEFO hanya dari batch A walau batch B lebih dulu kedaluwarsa.
  insert into sales_orders (customer_id) values (c) returning id into o;
  insert into sales_order_items (order_id, product_id, brand_id, qty_dasar, pricing_unit, harga_satuan) values (o, p, brA, 30, 'pack', 10000) returning id into oi;
  perform submit_sales_order(o);
  perform tst3.as_user(u_gudang);
  perform tst3.ok((select count(*) from suggest_fefo_picks(oi) where batch_id = batchA and qty_dasar = 30 and kurang = 0) = 1, 'usulan FEFO merek A memakai batch A');
  perform tst3.ok(not exists (select 1 from suggest_fefo_picks(oi) where batch_id = batchB), 'usulan FEFO tidak menyentuh batch merek B');
  perform tst3.ok(tst3.fails(format('select confirm_picks(%L, %L::jsonb)', o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'batch_id', batchB, 'qty_dasar', 30, 'alasan_ganti_batch', 'coba')))),
    'picking batch merek lain ditolak walau ada alasan');
  dn := confirm_picks(o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'batch_id', batchA, 'qty_dasar', 30)));
  perform tst3.as_su();
  perform tst3.ok((select saldo_dasar from v_stock_brand where product_id = p and brand_id = brA) = 20, 'stok merek A tinggal 20');
  perform tst3.ok((select saldo_dasar from v_stock_brand where product_id = p and brand_id = brB) = 20, 'stok merek B tidak berubah');

  -- Faktur memuat merek pada deskripsi.
  perform tst3.as_user(u_admin);
  perform issue_invoice(dn);
  perform tst3.as_su();
  perform tst3.ok(exists (select 1 from invoice_items where deskripsi = 'Produk Dua Merek (Merek A)'), 'deskripsi faktur memuat merek');

  -- Stok kurang dihitung per merek: order B 25 (stok B hanya 20) -> kurang 5.
  insert into sales_orders (customer_id) values (c) returning id into o;
  insert into sales_order_items (order_id, product_id, brand_id, qty_dasar, pricing_unit, harga_satuan) values (o, p, brB, 25, 'pack', 10000) returning id into oi_b;
  perform submit_sales_order(o);
  perform tst3.as_user(u_gudang);
  perform tst3.ok((select kurang from suggest_fefo_picks(oi_b) where batch_id is null) = 5, 'kekurangan dihitung per merek (B kurang 5)');
  perform tst3.as_su();

  -- Perlindungan: merek yang dipakai stok tidak bisa dilepas dari produk; yang belum dipakai bisa.
  perform tst3.ok(tst3.fails(format('delete from product_brands where product_id = %L and brand_id = %L', p, brA)), 'merek terpakai tidak bisa dilepas');
  insert into product_brands (product_id, brand_id) values (psolo, brA);
  delete from product_brands where product_id = psolo and brand_id = brA;
  perform tst3.ok(not exists (select 1 from product_brands where product_id = psolo and brand_id = brA), 'merek belum terpakai bisa dilepas');

  -- Hak akses: gudang tidak boleh mengubah merek.
  perform tst3.as_user(u_gudang);
  perform tst3.ok(tst3.fails($q$ insert into brands (nama) values ('Merek Gudang') $q$), 'gudang tidak bisa menambah merek');
  perform tst3.ok((select count(*) from brands) >= 3, 'gudang bisa melihat merek');
  perform tst3.as_su();

  raise notice 'OK: uji merek lulus';
end $$;
rollback;

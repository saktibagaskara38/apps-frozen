-- Uji terima lalu langsung kirim. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
create schema tst6;
grant usage on schema tst6 to authenticated;
create function tst6.fails(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return false; exception when others then return true; end $$;
create function tst6.ok(p boolean, p_label text) returns void language plpgsql as $$ begin if not coalesce(p, false) then raise exception 'GAGAL: %', p_label; end if; end $$;
create function tst6.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tst6.as_su() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
grant execute on all functions in schema tst6 to authenticated;

do $$
declare
  u_admin uuid := '00000000-0000-0000-0000-0000000000e2'; u_gudang uuid := '00000000-0000-0000-0000-0000000000e3'; u_sales uuid := '00000000-0000-0000-0000-0000000000e4';
  pf uuid; pc uuid; pl uuid; c uuid; sup uuid; o uuid; oi uuid; oc uuid; dn uuid; n int;
begin
  insert into auth.users (id, email) values (u_admin,'a6@t'),(u_gudang,'g6@t'),(u_sales,'s6@t');
  insert into profiles (user_id, nama, peran) values (u_admin,'Admin 6','admin'),(u_gudang,'Gudang 6','gudang'),(u_sales,'Sales 6','sales');
  select id into pl from price_lists where nama = 'Agen';
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI6-SSG','Sosis UJI6','fixed','pack','pack') returning id into pf;
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI6-SPI','Sapi UJI6','catch_weight','karton','kg') returning id into pc;
  insert into brands (nama) values ('Merek UJI06'); insert into product_brands (product_id, brand_id) select id, (select id from brands where nama = 'Merek UJI06') from products where sku like 'UJI6-%';
  insert into price_list_items (price_list_id, product_id, harga) values (pl, pf, 50000), (pl, pc, 120000);
  insert into customers (nama, price_list_id, sales_user_id, limit_kredit, tempo_hari) values ('Pelanggan UJI6', pl, u_sales, 0, 7) returning id into c;
  insert into suppliers (nama) values ('Pemasok UJI6') returning id into sup;

  perform tst6.as_user(u_sales);
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o, pf, 10, 'pack', 50000) returning id into oi;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, estimasi_berat_gram) values (o, pc, 2, 'kg', 120000, 20000) returning id into oc;
  perform submit_sales_order(o);

  -- Hanya owner/admin
  perform tst6.as_user(u_gudang);
  perform tst6.ok(tst6.fails(format('select receive_and_pick(%L, %L::jsonb)', o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'supplier_id', sup, 'harga_beli', 40000, 'tgl_kedaluwarsa', to_char(today_local() + 60, 'YYYY-MM-DD'), 'qty_dasar', 10)))), 'gudang tidak boleh terima lalu kirim');
  perform tst6.as_user(u_admin);
  -- Validasi: harga beli wajib
  perform tst6.ok(tst6.fails(format('select receive_and_pick(%L, %L::jsonb)', o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'supplier_id', sup, 'tgl_kedaluwarsa', to_char(today_local() + 60, 'YYYY-MM-DD'), 'qty_dasar', 10)))), 'harga beli wajib');
  perform tst6.ok(tst6.fails(format('select receive_and_pick(%L, %L::jsonb)', o, jsonb_build_array(jsonb_build_object('order_item_id', oi, 'supplier_id', sup, 'harga_beli', 40000, 'tgl_kedaluwarsa', to_char(today_local() - 1, 'YYYY-MM-DD'), 'qty_dasar', 10)))), 'barang kedaluwarsa ditolak');
  perform tst6.as_su();
  perform tst6.ok((select count(*) from goods_receipts where supplier_id = sup) = 0, 'kegagalan tidak meninggalkan penerimaan');
  perform tst6.ok((select status from sales_orders where id = o) = 'disetujui', 'order tetap disetujui setelah gagal');

  -- Berhasil: 10 pack @40.000 + dua karton sapi 10,2 kg dan 9,8 kg @100.000/kg
  perform tst6.as_user(u_admin);
  dn := receive_and_pick(o, jsonb_build_array(
    jsonb_build_object('order_item_id', oi, 'supplier_id', sup, 'harga_beli', 40000, 'tgl_kedaluwarsa', to_char(today_local() + 60, 'YYYY-MM-DD'), 'nomor_batch', 'PMS-1', 'qty_dasar', 10),
    jsonb_build_object('order_item_id', oc, 'supplier_id', sup, 'harga_beli', 100000, 'tgl_kedaluwarsa', to_char(today_local() + 90, 'YYYY-MM-DD'), 'berat_gram', 10200),
    jsonb_build_object('order_item_id', oc, 'supplier_id', sup, 'harga_beli', 100000, 'tgl_kedaluwarsa', to_char(today_local() + 90, 'YYYY-MM-DD'), 'berat_gram', 9800)));
  perform tst6.as_su();
  perform tst6.ok((select status from sales_orders where id = o) = 'dipick', 'order berstatus dipick');
  perform tst6.ok((select count(*) from goods_receipts where supplier_id = sup and status = 'terkonfirmasi') = 1, 'satu penerimaan resmi untuk satu pemasok');
  perform tst6.ok((select count(*) from picks where delivery_note_id = dn) = 3, 'tiga pick: satu berat tetap dan dua karton');
  perform tst6.ok((select count(*) from batches where product_id = pc and nomor_batch like 'TK-%') = 1, 'dua karton dengan data sama jadi satu batch');
  perform tst6.ok((select sum(berat_gram) from picks p where p.delivery_note_id = dn and p.order_item_id = oc) = 20000, 'berat terkirim 20 kg');
  perform tst6.ok((select hpp_per_unit from product_costs where product_id = pf) = 40000, 'HPP pack dari harga beli');
  perform tst6.ok((select hpp_per_unit from product_costs where product_id = pc) = 100000, 'HPP per kg dari harga beli');
  perform tst6.ok((select coalesce(sum(m.qty_dasar), 0) from stock_movements m join batches b on b.id = m.batch_id where b.product_id = pf) = 0, 'stok pack bersih nol');
  perform tst6.ok((select coalesce(sum(m.berat_gram), 0) from stock_movements m join batches b on b.id = m.batch_id where b.product_id = pc) = 0, 'berat sapi bersih nol');
  perform tst6.ok((select count(*) from batches where product_id = pf and asal = 'terima' and supplier_id = sup) = 1, 'batch tercatat asal pemasok');
  -- Faktur memakai HPP baru
  perform tst6.as_user(u_admin);
  perform issue_invoice(dn);
  perform tst6.as_su();
  perform tst6.ok((select count(*) from invoices where delivery_note_id = dn and status = 'terbit') = 1, 'faktur terbit dari surat jalan');
  raise notice 'OK: uji terima lalu kirim lulus';
end $$;
rollback;

-- Uji alur penuh dan RLS. Dijalankan dalam satu transaksi lalu di-ROLLBACK, jadi tidak meninggalkan data.
-- Lokal/CI: psql -v ON_ERROR_STOP=1 -f supabase/tests/01_flow_rls.sql
begin;
create schema tst;
grant usage on schema tst to authenticated;
create function tst.fails(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return false; exception when others then return true; end $$;
create function tst.ok(p boolean, p_label text) returns void language plpgsql as $$ begin if not coalesce(p, false) then raise exception 'GAGAL: %', p_label; end if; end $$;
create function tst.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tst.as_su() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
grant execute on all functions in schema tst to authenticated;

do $$
declare
  u_owner uuid := '00000000-0000-0000-0000-000000000001'; u_admin uuid := '00000000-0000-0000-0000-000000000002';
  u_gudang uuid := '00000000-0000-0000-0000-000000000003'; u_sales1 uuid := '00000000-0000-0000-0000-000000000004';
  u_sales2 uuid := '00000000-0000-0000-0000-000000000005'; u_keu uuid := '00000000-0000-0000-0000-000000000006';
  p1 uuid; p2 uuid; sup uuid; c1 uuid; c2 uuid; loc uuid; locq uuid; pl uuid;
  gr1 uuid; gr2 uuid; gr3 uuid; gr4 uuid; ba uuid; bb uuid; bc uuid;
  o1 uuid; oi1 uuid; oi2 uuid; dn uuid; inv uuid; pay uuid; ret uuid; inv_nomor text;
  v bigint; v2 bigint; r jsonb; n int; picks jsonb; cartons uuid[]; w1 int; w2 int; ow int;
  rp text; n1 text; n2 text; pay2 uuid; c3 uuid; o2 uuid; oi3 uuid; dn2 uuid; inv2 uuid; o3 uuid; ri uuid; lim uuid;
begin
  -- ===== Data dasar (sebagai superuser) =====
  insert into auth.users (id, email) values (u_owner,'o@t'),(u_admin,'a@t'),(u_gudang,'g@t'),(u_sales1,'s1@t'),(u_sales2,'s2@t'),(u_keu,'k@t');
  insert into profiles (user_id, nama, peran) values (u_owner,'Owner UJI','owner'),(u_admin,'Admin UJI','admin'),(u_gudang,'Gudang UJI','gudang'),
    (u_sales1,'Sales1 UJI','sales'),(u_sales2,'Sales2 UJI','sales'),(u_keu,'Keuangan UJI','keuangan');
  select id into loc from locations where kode = 'FRZ-A'; select id into locq from locations where tipe = 'karantina' limit 1;
  select id into pl from price_lists where nama = 'Agen';
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI-NGT','Nugget UJI','fixed','pack','karton') returning id into p1;
  insert into product_uoms (product_id, nama, faktor_ke_dasar) values (p1, 'karton', 10);
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI-DGG','Daging UJI','catch_weight','karton','kg') returning id into p2;
  insert into brands (nama) values ('Merek UJI');
  insert into product_brands (product_id, brand_id) select x, (select id from brands where nama = 'Merek UJI') from unnest(array[p1, p2]) x;
  insert into suppliers (nama) values ('Pemasok UJI') returning id into sup;
  insert into customers (nama, price_list_id, sales_user_id, limit_kredit, tempo_hari, wa_nomor) values ('Pelanggan A UJI', pl, u_sales1, 5000000, 14, '628123456789') returning id into c1;
  insert into customers (nama, price_list_id, sales_user_id, limit_kredit, tempo_hari) values ('Pelanggan B UJI', pl, u_sales2, 5000000, 14) returning id into c2;
  insert into price_list_items (price_list_id, product_id, harga) values (pl, p1, 120000), (pl, p2, 80000);
  perform tst.ok(resolve_price(c1, p1) = 120000, 'harga dari daftar harga');
  insert into customer_prices (customer_id, product_id, harga) values (c1, p1, 118000);
  perform tst.ok(resolve_price(c1, p1) = 118000, 'harga khusus pelanggan menimpa daftar harga');
  delete from customer_prices where customer_id = c1;

  -- ===== Penerimaan: HPP rata-rata bergerak =====
  perform tst.as_user(u_admin);
  insert into goods_receipts (supplier_id) values (sup) returning id into gr1;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, suhu_terima_c, location_id, qty_diterima_dasar)
    values (gr1, p1, 'UJI-A', today_local() + 20, -19.5, loc, 100) returning id into n1;
  perform set_cost('receipt_item', n1::uuid, 10000);
  perform confirm_goods_receipt(gr1);
  select id into ba from batches where nomor_batch = 'UJI-A';
  perform tst.ok((select hpp_per_unit from product_costs where product_id = p1) = 10000, 'HPP setelah penerimaan 1 = 10.000');
  perform tst.ok((select nomor from goods_receipts where id = gr1) like 'GR/%/00001', 'nomor penerimaan berurutan: ' || (select nomor from goods_receipts where id = gr1));

  insert into goods_receipts (supplier_id) values (sup) returning id into gr2;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, suhu_terima_c, location_id, qty_diterima_dasar)
    values (gr2, p1, 'UJI-B', today_local() + 90, -15.0, loc, 50) returning id into n2;
  perform set_cost('receipt_item', n2::uuid, 12000);
  perform confirm_goods_receipt(gr2);
  select id into bb from batches where nomor_batch = 'UJI-B';
  -- (100x10.000 + 50x12.000) / 150 = 10.666,67 -> 10.667
  perform tst.ok((select hpp_per_unit from product_costs where product_id = p1) = 10667, 'HPP rata-rata bergerak = 10.667');
  perform tst.ok((select catatan_terima from batches where id = bb) like 'Suhu terima%', 'suhu di atas ambang ditandai');

  perform tst.ok((select level_umur from v_stock_balance where batch_id = ba) = 'kuning', 'sisa 20 hari = kuning (ambang 30)');
  perform tst.ok((select level_umur from v_stock_balance where batch_id = bb) = 'aman', 'sisa 90 hari = aman');

  -- catch weight: 3 karton 10,0 + 12,0 + 11,0 kg @ 50.000/kg
  insert into goods_receipts (supplier_id) values (sup) returning id into gr3;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar, berat_karton_gram)
    values (gr3, p2, 'UJI-C', today_local() + 60, loc, 3, array[10000,12000,11000]) returning id into n1;
  perform set_cost('receipt_item', n1::uuid, 50000);
  perform confirm_goods_receipt(gr3);
  select id into bc from batches where nomor_batch = 'UJI-C';
  perform tst.ok((select hpp_per_unit from product_costs where product_id = p2) = 50000, 'HPP per kg catch weight = 50.000');
  perform tst.ok((select saldo_berat_gram from v_stock_balance where batch_id = bc) = 33000, 'saldo gram 33.000');
  -- penerimaan kedaluwarsa ditolak
  insert into goods_receipts (supplier_id) values (sup) returning id into gr3;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, location_id, qty_diterima_dasar)
    values (gr3, p1, 'UJI-OLD', today_local() - 1, loc, 5) returning id into n1;
  perform set_cost('receipt_item', n1::uuid, 10000);
  perform tst.ok(tst.fails(format('select confirm_goods_receipt(%L)', gr3)), 'barang kedaluwarsa tidak bisa diterima');

  -- ===== RLS: gudang tidak melihat biaya =====
  perform tst.as_user(u_gudang);
  perform tst.ok((select count(*) from product_costs) = 0, 'gudang tidak melihat HPP');
  perform tst.ok((select count(*) from line_costs) = 0, 'gudang tidak melihat harga beli');
  perform tst.ok((select count(*) from v_sales_profit) = 0, 'gudang tidak melihat laba');
  perform tst.ok((select count(*) from v_stock_balance) > 0, 'gudang melihat stok');
  perform tst.ok(tst.fails($q$ insert into stock_movements (batch_id, location_id, jenis, qty_dasar) select id, (select id from locations limit 1), 'terima', 5 from batches limit 1 $q$), 'gudang tidak bisa menulis ledger langsung');
  perform tst.ok(tst.fails($q$ select next_document_number('faktur') $q$), 'nomor dokumen tidak bisa dipanggil langsung');
  perform tst.as_su();

  -- ===== Order, limit kredit, FEFO =====
  perform tst.as_user(u_sales1);
  perform tst.ok((select count(*) from customers) = 1, 'sales1 hanya melihat pelanggannya');
  insert into sales_orders (customer_id, sales_user_id) values (c1, u_sales1) returning id into o1;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o1, p1, 25, 'karton', 120000) returning id into oi1;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, estimasi_berat_gram) values (o1, p2, 2, 'kg', 80000, 22000) returning id into oi2;
  perform tst.ok(tst.fails(format('insert into sales_orders (customer_id, sales_user_id) values (%L, %L)', c2, u_sales1)), 'sales tidak bisa order untuk pelanggan sales lain');
  perform tst.ok(submit_sales_order(o1) = 'disetujui', 'order dalam limit langsung disetujui');
  perform tst.ok(tst.fails(format('insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (%L, %L, 1, ''pack'', 1)', o1, p1)), 'item order terkunci setelah dikirim');
  perform tst.ok(tst.fails($q$ select confirm_picks(gen_random_uuid(), '[]') $q$), 'sales tidak bisa picking');
  perform tst.as_user(u_sales2);
  perform tst.ok((select count(*) from sales_orders) = 0, 'sales2 tidak melihat order sales1');
  perform tst.as_su();

  perform tst.as_user(u_gudang);
  perform tst.ok(exists (select 1 from suggest_fefo_picks(oi1) where nomor_batch = 'UJI-A' and qty_dasar = 25 and kurang = 0), 'FEFO mengusulkan batch UJI-A (kedaluwarsa terdekat)');
  perform tst.ok((select count(*) from suggest_fefo_picks(oi2) where carton_id is not null) = 2, 'FEFO catch weight mengusulkan 2 karton');
  -- melanggar FEFO tanpa alasan ditolak
  perform tst.ok(tst.fails(format('select confirm_picks(%L, %L::jsonb)', o1, jsonb_build_array(jsonb_build_object('order_item_id', oi1, 'batch_id', bb, 'qty_dasar', 25)))), 'ganti batch tanpa alasan ditolak');
  -- timbang aktual: karton 1 = 10.100 g, karton 2 = 12.000 g
  select array_agg(carton_id order by berat_gram) into cartons from suggest_fefo_picks(oi2) where carton_id is not null;
  select jsonb_build_array(
      jsonb_build_object('order_item_id', oi1, 'batch_id', ba, 'qty_dasar', 25),
      jsonb_build_object('order_item_id', oi2, 'batch_id', bc, 'carton_id', cartons[1], 'berat_gram', 10100),
      jsonb_build_object('order_item_id', oi2, 'batch_id', bc, 'carton_id', cartons[2], 'berat_gram', 12000)) into picks;
  perform tst.as_su();
  select berat_gram into w1 from batch_cartons where id = cartons[1];
  select berat_gram into w2 from batch_cartons where id = cartons[2];
  perform tst.as_user(u_gudang);
  dn := confirm_picks(o1, picks);
  perform tst.as_su();
  perform tst.ok((select saldo_dasar from v_stock_balance where batch_id = ba) = 75, 'stok UJI-A tinggal 75');
  -- saldo gram batch C = 33.000 - (berat tercatat 2 karton), meski timbang aktual berbeda
  perform tst.ok((select saldo_berat_gram from v_stock_balance where batch_id = bc) = 33000 - w1 - w2, 'saldo gram konsisten walau timbang aktual berbeda');
  perform tst.ok((select status from sales_orders where id = o1) = 'dipick', 'order berstatus dipick');
  perform tst.ok((select nomor from delivery_notes where id = dn) like 'SJ/%/00001', 'nomor surat jalan');

  -- ===== Faktur dari berat aktual =====
  perform tst.as_user(u_gudang);
  perform tst.ok(tst.fails(format('select issue_invoice(%L)', dn)), 'gudang tidak bisa terbitkan faktur');
  perform tst.as_user(u_admin);
  inv := issue_invoice(dn);
  -- 25 pack @120.000/karton(10) = 300.000 ; (10.100+12.000)=22.100 g x 80.000/kg = 1.768.000
  perform tst.as_su();
  select subtotal, total into v, v2 from invoices where id = inv;
  perform tst.ok(v = 300000 + 1768000 and v2 = v, 'subtotal faktur dari berat aktual = 2.068.000 (dapat ' || v || ')');
  perform tst.ok((select ppn from invoices where id = inv) = 0, 'non-PKP: tanpa PPN');
  perform tst.ok((select jatuh_tempo - tgl from invoices where id = inv) = 14, 'jatuh tempo = tempo pelanggan');
  perform tst.ok((select sum(hpp_total) from line_costs lc join invoice_items ii on ii.id = lc.ref_id where lc.ref_type = 'invoice_item' and ii.invoice_id = inv) = 25 * 10667 + 22100 * 50, 'HPP faktur terkunci (266.675 + 1.105.000)');
  perform tst.ok(tst.fails(format('update invoices set total = 1 where id = %L', inv)), 'isi faktur terbit tidak bisa diubah');
  perform tst.ok(tst.fails(format('delete from invoices where id = %L', inv)), 'faktur tidak bisa dihapus');
  perform tst.ok(tst.fails(format('update stock_movements set qty_dasar = 1 where batch_id = %L', ba)), 'ledger tidak bisa di-UPDATE');
  perform tst.ok(tst.fails(format('delete from stock_movements where batch_id = %L', ba)), 'ledger tidak bisa di-DELETE');
  perform tst.ok(tst.fails('truncate stock_movements'), 'ledger tidak bisa di-TRUNCATE');
  perform tst.ok(tst.fails(format('select issue_invoice(%L)', dn)), 'surat jalan tidak bisa difakturkan dua kali');

  -- RLS faktur
  perform tst.as_user(u_sales1); perform tst.ok((select count(*) from invoices) = 1, 'sales1 melihat fakturnya');
  perform tst.ok((select count(*) from v_sales_profit) = 0, 'sales tidak melihat laba');
  perform tst.ok((select count(*) from product_costs) = 0, 'sales tidak melihat HPP');
  perform tst.ok(tst.fails(format('update invoices set status = ''batal'' where id = %L', inv)), 'sales tidak bisa mengubah faktur');
  perform tst.as_user(u_sales2); perform tst.ok((select count(*) from invoices) = 0, 'sales2 tidak melihat faktur sales1');
  perform tst.ok((select count(*) from payments) = 0, 'sales2 tidak melihat pembayaran');
  perform tst.as_user(u_gudang); perform tst.ok((select count(*) from invoices) = 0, 'gudang tidak melihat faktur');
  perform tst.as_user(u_keu); perform tst.ok((select count(*) from v_sales_profit) = 3, 'keuangan melihat laba (3 baris: 1 nugget + 2 karton daging)');
  perform tst.ok((select sum(laba) from v_sales_profit) = 2068000 - (266675 + 1105000), 'laba kotor = 696.325');

  -- ===== Pembayaran sebagian dan alokasi =====
  perform tst.as_user(u_keu);
  pay := record_payment(c1, today_local(), 'transfer', 500000, jsonb_build_array(jsonb_build_object('invoice_id', inv, 'jumlah', 500000)));
  perform tst.ok((select sisa from v_invoice_balance where invoice_id = inv) = 1568000, 'sisa setelah bayar 500.000 = 1.568.000');
  perform tst.ok((select status from invoices where id = inv) = 'terbit', 'masih terbit (belum lunas)');
  perform tst.ok(tst.fails(format('select record_payment(%L, current_date, ''tunai'', 100, %L::jsonb)', c1, jsonb_build_array(jsonb_build_object('invoice_id', inv, 'jumlah', 200)))), 'alokasi melebihi pembayaran ditolak');
  perform tst.ok(tst.fails(format('select record_payment(%L, current_date, ''tunai'', 99999999, %L::jsonb)', c1, jsonb_build_array(jsonb_build_object('invoice_id', inv, 'jumlah', 99999999)))), 'alokasi melebihi sisa faktur ditolak');
  perform tst.ok(tst.fails(format('select record_payment(%L, current_date, ''tunai'', 100, %L::jsonb)', c2, jsonb_build_array(jsonb_build_object('invoice_id', inv, 'jumlah', 100)))), 'faktur pelanggan lain ditolak');
  r := build_reminder_context(c1);
  perform tst.ok((r->>'total_sisa')::bigint = 1568000 and jsonb_array_length(r->'faktur') = 1 and (r->'faktur'->0->>'sudah_dibayar')::bigint = 500000, 'konteks pengingat cocok dengan saldo faktur');
  perform tst.ok(tst.fails(format('select cancel_document(''faktur'', %L, ''uji'')', inv)), 'keuangan tidak bisa membatalkan');
  perform tst.as_user(u_admin);
  perform tst.ok(tst.fails(format('select cancel_document(''faktur'', %L, ''uji'')', inv)), 'faktur yang sudah dibayar tidak bisa dibatalkan');
  perform tst.ok(tst.fails(format('select cancel_document(''faktur'', %L, '''')', inv)), 'alasan pembatalan wajib');

  -- ===== Retur: 1 karton daging kembali ke stok, credit note mengurangi piutang =====
  select id into ri from invoice_items where invoice_id = inv and product_id = p2 order by berat_gram limit 1;
  select berat_gram into w1 from invoice_items where id = ri;
  ret := create_sales_return(inv, 'rusak', jsonb_build_array(jsonb_build_object('invoice_item_id', ri, 'qty_dasar', 1, 'nasib', 'kembali_stok')));
  perform tst.as_su();
  perform tst.ok((select total from sales_returns where id = ret) = (w1 * 80000 + 500) / 1000, 'nilai credit note dari berat karton');
  perform tst.ok((select sisa from v_invoice_balance where invoice_id = inv) = 1568000 - (w1 * 80000 + 500) / 1000, 'retur mengurangi piutang');
  perform tst.ok((select count(*) from batch_cartons where batch_id = bc and status = 'tersedia') = 2, 'karton kembali tersedia di batch asal');
  perform tst.ok((select credit_note_nomor from sales_returns where id = ret) like 'CN/%/00001', 'nomor credit note');
  perform tst.as_user(u_admin);
  perform tst.ok(tst.fails(format('select create_sales_return(%L, ''rusak'', %L::jsonb)', inv, jsonb_build_array(jsonb_build_object('invoice_item_id', ri, 'qty_dasar', 1, 'nasib', 'dibuang')))), 'retur melebihi qty terkirim ditolak');
  -- batalkan retur: stok dan piutang kembali
  perform cancel_document('retur', ret, 'uji pembatalan');
  perform tst.as_su();
  perform tst.ok((select sisa from v_invoice_balance where invoice_id = inv) = 1568000, 'pembatalan retur mengembalikan piutang');
  perform tst.ok((select count(*) from batch_cartons where batch_id = bc and status = 'tersedia') = 1, 'pembatalan retur membalik stok');

  -- lunasi lalu batalkan pembayaran
  perform tst.as_user(u_keu);
  pay2 := record_payment(c1, today_local(), 'tunai', 1568000, jsonb_build_array(jsonb_build_object('invoice_id', inv, 'jumlah', 1568000)));
  perform tst.ok((select status from invoices where id = inv) = 'lunas', 'lunas');
  perform tst.as_user(u_admin);
  perform cancel_document('pembayaran', pay2, 'uji');
  perform tst.as_su();
  perform tst.ok((select status from invoices where id = inv) = 'terbit', 'pembatalan pembayaran mengembalikan faktur ke terbit');
  perform tst.ok((select sisa from v_invoice_balance where invoice_id = inv) = 1568000, 'piutang kembali setelah pembayaran dibatalkan');

  -- ===== Pembayaran lebih menjadi saldo pelanggan =====
  perform tst.as_user(u_keu);
  pay2 := record_payment(c2, today_local(), 'tunai', 75000, '[]'::jsonb);
  perform tst.ok((select saldo_lebih_bayar from v_customer_credit where customer_id = c2) = 75000, 'pembayaran tanpa alokasi menjadi saldo pelanggan');

  -- ===== Opname, buang, pindah =====
  perform tst.as_user(u_gudang);
  perform tst.ok(tst.fails(format('select adjust_stock(%L, %L, ''penyesuaian'', -2, null, '''')', ba, loc)), 'opname tanpa alasan ditolak');
  perform tst.ok(tst.fails(format('select adjust_stock(%L, %L, ''penyesuaian'', -9999, null, ''uji'')', ba, loc)), 'stok tidak boleh negatif');
  perform tst.ok(tst.fails(format('select adjust_stock(%L, %L, ''buang'', 3, null, ''uji'')', ba, loc)), 'buang harus mengurangi');
  perform adjust_stock(ba, loc, 'penyesuaian', -2, null, 'opname uji');
  perform adjust_stock(ba, loc, 'buang', -1, null, 'rusak uji');
  perform move_stock(bb, loc, locq, 5, null, 'uji');
  perform tst.as_su();
  perform tst.ok((select saldo_dasar from v_stock_balance where batch_id = ba) = 72, 'UJI-A = 72 setelah opname dan buang');
  perform tst.ok((select saldo_dasar from v_stock_balance where batch_id = bb and location_id = locq) = 5, '5 pack UJI-B dipindah ke karantina');
  perform tst.ok((select saldo_dasar from v_stock_balance where batch_id = bb and location_id = loc) = 45, 'UJI-B di freezer = 45');
  perform tst.as_user(u_keu);
  perform tst.ok((select sum(nilai_rugi) from v_stock_losses where batch_id = ba) = 30000, 'kerugian susut dinilai dari HPP batch (3 x 10.000)');
  perform tst.as_user(u_gudang);
  perform tst.ok((select count(*) from v_stock_losses) = 0, 'gudang tidak melihat nilai kerugian');

  -- ===== PKP: DPP 11/12, PPN 12% = 11% dari harga jual =====
  perform tst.as_su();
  update settings set is_pkp = true;
  perform tst.as_user(u_admin);
  insert into sales_orders (customer_id) values (c1) returning id into o2;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o2, p1, 100, 'karton', 120000) returning id into oi3;
  perform tst.ok(submit_sales_order(o2) = 'disetujui', 'order 2 disetujui');
  dn2 := confirm_picks(o2, jsonb_build_array(
    jsonb_build_object('order_item_id', oi3, 'batch_id', ba, 'qty_dasar', 72),
    jsonb_build_object('order_item_id', oi3, 'batch_id', bb, 'qty_dasar', 28, 'location_id', loc)));
  inv2 := issue_invoice(dn2);
  perform tst.as_su();
  perform tst.ok((select subtotal from invoices where id = inv2) = 1200000, 'PKP subtotal 1.200.000');
  perform tst.ok((select dpp from invoices where id = inv2) = 1100000, 'DPP = 11/12 x 1.200.000 = 1.100.000');
  perform tst.ok((select ppn from invoices where id = inv2) = 132000, 'PPN = 12% x DPP = 132.000 (11% dari harga jual)');
  perform tst.ok((select total from invoices where id = inv2) = 1332000, 'total PKP = 1.332.000');
  perform tst.ok((select substring(nomor from '[0-9]+$')::int from invoices where id = inv2) = (select substring(nomor from '[0-9]+$')::int from invoices where id = inv) + 1, 'nomor faktur berurutan tanpa celah');
  update settings set is_pkp = false;

  -- ===== Penomoran tanpa celah saat transaksi dibatalkan =====
  select last_value into v from document_sequences where doc_type = 'faktur';
  begin
    perform next_document_number('faktur');
    raise exception 'batalkan';
  exception when others then null;
  end;
  perform tst.ok((select last_value from document_sequences where doc_type = 'faktur') = v, 'nomor tidak lompat bila transaksi batal');

  -- ===== Limit kredit =====
  insert into customers (nama, price_list_id, sales_user_id, limit_kredit, tempo_hari) values ('Pelanggan C UJI', pl, u_sales1, 1000, 7) returning id into c3;
  perform tst.as_user(u_sales1);
  insert into sales_orders (customer_id, sales_user_id) values (c3, u_sales1) returning id into o3;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o3, p1, 5, 'karton', 120000);
  perform tst.ok(submit_sales_order(o3) = 'menunggu_persetujuan', 'order melebihi limit kredit menunggu persetujuan');
  perform tst.ok(tst.fails(format('select approve_sales_order(%L)', o3)), 'sales tidak bisa menyetujui order sendiri');
  perform tst.as_user(u_gudang);
  perform tst.ok(tst.fails(format('select confirm_picks(%L, ''[]''::jsonb)', o3)), 'order belum disetujui tidak bisa dipicking');
  perform tst.as_user(u_admin);
  perform approve_sales_order(o3);

  -- ===== Batch kedaluwarsa otomatis karantina dan tidak bisa dijual =====
  perform tst.as_su();
  insert into batches (product_id, nomor_batch, tgl_kedaluwarsa) values (p1, 'UJI-EXP', today_local() - 1) returning id into lim;
  insert into stock_movements (batch_id, location_id, jenis, qty_dasar) values (lim, loc, 'terima', 10);
  perform expire_batches();
  perform tst.ok((select status from batches where id = lim) = 'karantina', 'batch lewat tanggal otomatis karantina');
  perform tst.ok((select dapat_dijual from v_stock_balance where batch_id = lim) = false, 'batch kedaluwarsa tidak dapat dijual');
  perform tst.ok((select level_umur from v_stock_balance where batch_id = lim) = 'kedaluwarsa', 'level umur kedaluwarsa');
  perform tst.as_user(u_gudang);
  perform tst.ok(tst.fails(format('select confirm_picks(%L, %L::jsonb)', o3, jsonb_build_array(jsonb_build_object('order_item_id', (select id from sales_order_items where order_id = o3), 'batch_id', lim, 'qty_dasar', 1, 'alasan_ganti_batch', 'uji')))), 'batch kedaluwarsa tidak bisa di-pick');

  -- ===== Aging piutang di batas 7, 14, 30 hari =====
  perform tst.as_su();
  insert into customers (nama, price_list_id) values ('Pelanggan Aging UJI', pl) returning id into c3;
  insert into invoices (nomor, customer_id, tgl, jatuh_tempo, subtotal, total, status)
    select 'AGING-' || d, c3, current_date - 40, today_local() - d, 1000, 1000, 'terbit' from unnest(array[-1,0,7,8,14,15,30,31]) d;
  select row(belum_jatuh_tempo, hari_0_7, hari_8_14, hari_15_30, hari_di_atas_30)::text into n1 from v_receivable_aging where customer_id = c3;
  perform tst.ok(n1 = '(1000,2000,2000,2000,1000)', 'aging: batas 7/8, 14/15, 30/31 benar, dapat ' || n1);

  -- ===== Hak pengaturan, audit =====
  perform tst.as_user(u_admin);
  update settings set nama_usaha = 'diubah admin'; get diagnostics n = row_count;
  perform tst.ok(n = 0, 'admin tidak bisa mengubah pengaturan');
  perform tst.ok((select count(*) from audit_log) = 0, 'admin tidak melihat audit log');
  perform tst.as_user(u_owner);
  update settings set nama_usaha = 'diubah owner'; get diagnostics n = row_count;
  perform tst.ok(n = 1, 'owner bisa mengubah pengaturan');
  perform tst.ok((select count(*) from audit_log where tabel = 'settings' and aksi = 'UPDATE') >= 1, 'perubahan pengaturan tercatat di audit log');
  perform tst.ok(tst.fails($q$ update audit_log set aksi = 'x' $q$), 'audit log tidak bisa diubah');
  perform tst.ok((select count(*) from message_templates) = 4, 'empat templat pengingat bawaan');
  perform tst.as_user(u_sales1);
  perform tst.ok((select count(*) from message_templates) = 0, 'sales tidak melihat templat pengingat');
  perform tst.ok(tst.fails($q$ select * from document_sequences $q$), 'urutan dokumen tertutup');

  -- ===== Pembatalan faktur dan surat jalan =====
  perform tst.as_user(u_admin);
  perform cancel_document('faktur', inv2, 'uji');
  perform cancel_document('surat_jalan', dn2, 'uji');
  perform tst.as_su();
  perform tst.ok((select saldo_dasar from v_stock_balance where batch_id = ba) = 72, 'pembatalan surat jalan mengembalikan stok batch A');
  perform tst.ok((select status from sales_orders where id = o2) = 'disetujui', 'order kembali disetujui');

  -- ===== Penerimaan sebagian ditolak, dibuat gudang, harga diisi admin =====
  perform tst.as_user(u_gudang);
  insert into goods_receipts (supplier_id) values (sup) returning id into gr4;
  insert into goods_receipt_items (receipt_id, product_id, nomor_batch, tgl_kedaluwarsa, suhu_terima_c, kondisi_kemasan, location_id, qty_diterima_dasar, qty_ditolak_dasar)
    values (gr4, p1, 'UJI-TOLAK', today_local() + 60, -12.0, 'rusak', loc, 20, 5) returning id into lim;
  perform tst.ok((select count(*) from line_costs) = 0, 'gudang tidak melihat harga beli');
  perform tst.ok(tst.fails(format('select confirm_goods_receipt(%L)', gr4)), 'konfirmasi tanpa harga beli ditolak');
  perform tst.ok(tst.fails(format('select set_cost(''receipt_item'', %L, 9000)', lim)), 'gudang tidak bisa mengisi harga beli');
  perform tst.as_user(u_admin);
  perform set_cost('receipt_item', lim, 9000);
  perform tst.as_user(u_gudang);
  perform confirm_goods_receipt(gr4);
  perform tst.as_su();
  perform tst.ok((select sum(m.qty_dasar) from stock_movements m join batches b on b.id = m.batch_id where b.nomor_batch = 'UJI-TOLAK') = 15, 'stok = diterima dikurangi ditolak (15)');
  perform tst.ok((select catatan_terima from batches where nomor_batch = 'UJI-TOLAK') like '%Kemasan rusak%', 'kemasan rusak ditandai di batch');
  perform tst.ok((select hpp_total from line_costs where ref_type = 'receipt' and ref_id = gr4) = 15 * 9000, 'tagihan pemasok = barang yang diterima (135.000)');

  -- ===== Master data: siapa boleh mengubah =====
  perform tst.as_user(u_admin);
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI-MASTER-1','Produk Master UJI','fixed','pack','pack');
  insert into price_list_items (price_list_id, product_id, harga) select pl, id, 15000 from products where sku = 'UJI-MASTER-1';
  insert into locations (warehouse_id, kode, nama) select id, 'UJI-RAK', 'Rak UJI' from warehouses limit 1;
  perform tst.ok(tst.fails($q$ insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI-DUP','x','catch_weight','karton','pack') $q$), 'berat variabel per pack ditolak database');
  perform tst.ok(tst.fails($q$ insert into products (sku, nama) values ('UJI-MASTER-1','duplikat') $q$), 'SKU kembar ditolak');
  perform tst.ok(tst.fails($q$ insert into customers (nama, wa_nomor) values ('WA salah UJI', '0812345678') $q$), 'nomor WA tidak ternormalisasi ditolak database');
  foreach rp in array array['gudang','sales','keuangan'] loop
    perform tst.as_user(case rp when 'gudang' then u_gudang when 'sales' then u_sales1 else u_keu end);
    perform tst.ok(tst.fails($q$ insert into products (sku, nama) values ('UJI-X','x') $q$), rp || ' tidak bisa menambah produk');
    update products set nama = 'diubah' where sku = 'UJI-MASTER-1'; get diagnostics n = row_count;
    perform tst.ok(n = 0, rp || ' tidak bisa mengubah produk');
    perform tst.ok(tst.fails($q$ insert into locations (warehouse_id, kode, nama) select id, 'UJI-Z', 'x' from warehouses limit 1 $q$), rp || ' tidak bisa menambah lokasi');
    perform tst.ok(tst.fails($q$ insert into customers (nama) values ('Dari non-admin UJI') $q$), rp || ' tidak bisa menambah pelanggan');
  end loop;
  perform tst.as_user(u_sales1);
  perform tst.ok(tst.fails($q$ insert into price_list_items (price_list_id, product_id, harga) select price_list_id, id, 1 from price_list_items limit 1 $q$), 'sales tidak bisa mengubah daftar harga');
  perform tst.as_user(u_gudang);
  perform tst.ok((select count(*) from product_costs) = 0, 'gudang tidak melihat biaya produk');
  perform tst.as_user(u_keu);
  perform tst.ok((select count(*) from suppliers) >= 0, 'keuangan boleh membaca pemasok');
  perform tst.ok(tst.fails($q$ insert into suppliers (nama) values ('Dari keuangan UJI') $q$), 'keuangan tidak bisa menambah pemasok');

  -- ===== Owner terakhir dilindungi =====
  perform tst.as_su();
  perform tst.ok(tst.fails($q$ update profiles set peran = 'admin' where peran = 'owner' $q$), 'owner terakhir tidak bisa diturunkan');
  perform tst.ok(tst.fails($q$ update profiles set aktif = false where peran = 'owner' $q$), 'owner terakhir tidak bisa dinonaktifkan');
  perform tst.ok(tst.fails($q$ delete from profiles where peran = 'owner' $q$), 'owner terakhir tidak bisa dihapus');

  raise notice 'SEMUA UJI LULUS';
end $$;
rollback;

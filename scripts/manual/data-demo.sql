-- Data contoh FIKTIF untuk membuat tangkapan layar manual book. Dijalankan di Postgres lokal (lihat scripts/manual/README.md).
-- JANGAN dijalankan di database produksi.
\set ON_ERROR_STOP on
do $$
declare
  u_owner uuid := '00000000-0000-0000-0000-00000000a001'; u_admin uuid := '00000000-0000-0000-0000-00000000a002';
  u_keu uuid := '00000000-0000-0000-0000-00000000a003'; u_gudang uuid := '00000000-0000-0000-0000-00000000a004';
  u_s1 uuid := '00000000-0000-0000-0000-00000000a005'; u_s2 uuid := '00000000-0000-0000-0000-00000000a006';
  pl_agen uuid; pl_grosir uuid; loc_a uuid; loc_b uuid;
  cat_nug uuid; cat_sos uuid; cat_bak uuid; cat_ayam uuid; cat_sapi uuid; cat_sea uuid; cat_dim uuid; cat_kent uuid;
  p record; pr uuid[]; sup1 uuid; sup2 uuid; sup3 uuid;
  c1 uuid; c2 uuid; c3 uuid; c4 uuid; c5 uuid;
  gr uuid; gi uuid; po uuid; i int;
  o uuid; oi uuid; dn uuid; inv uuid; pay uuid;
  pid_nug uuid; pid_sos uuid; pid_bak uuid; pid_ken uuid; pid_dim uuid; pid_otk uuid; pid_udg uuid; pid_sapi uuid;
  carts uuid[]; picks jsonb;
begin
  -- ===== Pengguna =====
  insert into auth.users (id, email) values (u_owner,'rina@belujaya.example'),(u_admin,'dewi@belujaya.example'),(u_keu,'bagas@belujaya.example'),
    (u_gudang,'agus@belujaya.example'),(u_s1,'dedi@belujaya.example'),(u_s2,'sari@belujaya.example');
  insert into profiles (user_id, nama, email, peran, harus_ganti_sandi) values
    (u_owner,'Rina Nugraha','rina@belujaya.example','owner',false),(u_admin,'Dewi Lestari','dewi@belujaya.example','admin',false),
    (u_keu,'Bagas Pratama','bagas@belujaya.example','keuangan',false),(u_gudang,'Agus Setiawan','agus@belujaya.example','gudang',false),
    (u_s1,'Dedi Kurniawan','dedi@belujaya.example','sales',false),(u_s2,'Sari Wulandari','sari@belujaya.example','sales',true);
  update settings set nama_usaha='Beku Jaya Distribusi', alamat='Jl. Raya Industri No. 12, Bekasi', telp='0215551234',
    info_pembayaran='Transfer ke BCA 1234567890 a.n. Beku Jaya Distribusi.';

  select id into pl_agen from price_lists where nama='Agen'; select id into pl_grosir from price_lists where nama='Grosir';
  select id into loc_a from locations where kode='FRZ-A'; select id into loc_b from locations where kode='FRZ-B';
  select id into cat_nug from categories where nama='Nugget'; select id into cat_sos from categories where nama='Sosis';
  select id into cat_bak from categories where nama='Bakso'; select id into cat_ayam from categories where nama='Ayam';
  select id into cat_sapi from categories where nama='Daging Sapi'; select id into cat_sea from categories where nama='Seafood';
  select id into cat_dim from categories where nama='Dimsum'; select id into cat_kent from categories where nama='Kentang dan Sayur Beku';

  -- ===== Produk =====
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('NGT-500','Nugget Ayam Crispy 500 g',cat_nug,'fixed','pack','pack',60,180) returning id into pid_nug;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('SSP-1000','Sosis Sapi Premium 1 kg',cat_sos,'fixed','pack','pack',40,180) returning id into pid_sos;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('BSU-050','Bakso Sapi Urat 50 pcs',cat_bak,'fixed','pack','pack',40,150) returning id into pid_bak;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('KTG-2500','Kentang Goreng 2,5 kg',cat_kent,'fixed','pack','pack',30,365) returning id into pid_ken;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('DMS-020','Dimsum Ayam 20 pcs',cat_dim,'fixed','pack','pack',50,180) returning id into pid_dim;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('OTK-1000','Otak-otak Ikan 1 kg',cat_sea,'fixed','pack','pack',25,120) returning id into pid_otk;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('UDG-1000','Udang Kupas 41/50 (karton ± 10 kg)',cat_sea,'catch_weight','karton','kg',5,180) returning id into pid_udg;
  insert into products (sku,nama,category_id,tracking,base_uom,pricing_unit,min_stock,shelf_life_days) values ('SPI-SLC','Daging Sapi Slice (karton ± 12 kg)',cat_sapi,'catch_weight','karton','kg',4,180) returning id into pid_sapi;
  insert into brands (nama) values ('Merek Demo') on conflict (nama) do nothing;
  insert into product_brands (product_id, brand_id) select p.id, b.id from products p cross join brands b where b.nama = 'Merek Demo' on conflict do nothing;
  insert into product_uoms (product_id,nama,faktor_ke_dasar) values (pid_nug,'karton',10),(pid_sos,'karton',10),(pid_bak,'karton',20),(pid_ken,'karton',4),(pid_dim,'karton',12),(pid_otk,'karton',10);
  insert into price_list_items (price_list_id,product_id,harga) values
    (pl_agen,pid_nug,42000),(pl_agen,pid_sos,68000),(pl_agen,pid_bak,56000),(pl_agen,pid_ken,74000),(pl_agen,pid_dim,36000),(pl_agen,pid_otk,49000),(pl_agen,pid_udg,105000),(pl_agen,pid_sapi,128000),
    (pl_grosir,pid_nug,39500),(pl_grosir,pid_sos,64000),(pl_grosir,pid_bak,53000),(pl_grosir,pid_ken,70000),(pl_grosir,pid_dim,34000),(pl_grosir,pid_otk,46500),(pl_grosir,pid_udg,99000),(pl_grosir,pid_sapi,121000);

  -- ===== Pemasok dan pelanggan =====
  insert into suppliers (nama,kontak,telp,alamat) values ('PT Sumber Pangan Beku','Pak Hendra','0218881111','Cikarang') returning id into sup1;
  insert into suppliers (nama,kontak,telp,alamat) values ('CV Laut Nusantara','Bu Lilis','0314442222','Surabaya') returning id into sup2;
  insert into suppliers (nama,kontak,telp,alamat) values ('UD Daging Prima','Pak Yusuf','0222223333','Bandung') returning id into sup3;
  insert into customers (nama,tipe,price_list_id,sales_user_id,limit_kredit,tempo_hari,alamat,telp,wa_nomor) values ('Toko Berkah Jaya','toko',pl_agen,u_s1,15000000,14,'Pasar Baru Blok C-12, Bekasi','0218001001','6281200000001') returning id into c1;
  insert into customers (nama,tipe,price_list_id,sales_user_id,limit_kredit,tempo_hari,alamat,telp,wa_nomor) values ('Minimarket Mitra 99','agen',pl_grosir,u_s1,30000000,30,'Jl. Kalimalang No. 99, Bekasi','0218001002','6281200000002') returning id into c2;
  insert into customers (nama,tipe,price_list_id,sales_user_id,limit_kredit,tempo_hari,alamat,telp,wa_nomor) values ('Warung Bu Ratna','reseller',pl_agen,u_s2,5000000,7,'Jl. Melati 5, Tambun','0218001003','6281200000003') returning id into c3;
  insert into customers (nama,tipe,price_list_id,sales_user_id,limit_kredit,tempo_hari,alamat,telp,wa_nomor) values ('Resto Laut Biru','restoran',pl_agen,u_s2,10000000,14,'Jl. Pantai Indah 3, Jakarta Utara','0218001004','6281200000004') returning id into c4;
  insert into customers (nama,tipe,price_list_id,sales_user_id,limit_kredit,tempo_hari,alamat,telp,wa_nomor) values ('Kedai Sinar Pagi','kafe',pl_agen,u_s1,8000000,14,'Jl. Sudirman 21, Cikarang','0218001005','6281200000005') returning id into c5;
  insert into customer_prices (customer_id,product_id,harga) values (c2,pid_nug,38500),(c2,pid_dim,33000);

  -- ===== Pembelian dan penerimaan (sebagai admin) =====
  perform set_config('request.jwt.claim.sub', u_admin::text, false);
  insert into purchase_orders (supplier_id, tgl_perkiraan_tiba, catatan) values (sup1, today_local()+3, 'Restok nugget dan sosis') returning id into po;
  insert into purchase_order_items (po_id,product_id,qty_pesan_dasar) values (po,pid_nug,200),(po,pid_sos,120);
  perform place_purchase_order(po);
  insert into purchase_orders (supplier_id, catatan) values (sup2, 'Draft pesanan seafood') returning id into po;
  insert into purchase_order_items (po_id,product_id,qty_pesan_dasar) values (po,pid_otk,60);

  -- (produk, batch, umur kedaluwarsa hari, qty, harga pokok per pack, lokasi, suhu)
  for p in select * from (values
    (pid_nug,'NGT-2411A',97,184,31000,loc_a,-19.0),(pid_sos,'SSP-2410B',42,96,50000,loc_a,-18.5),(pid_bak,'BSU-2409C',75,62,40000,loc_b,-19.2),
    (pid_ken,'KTG-2408D',8,58,52000,loc_b,-18.4),(pid_dim,'DMS-2411E',113,240,26000,loc_a,-19.5),(pid_otk,'OTK-2411F',35,38,34000,loc_b,-16.5)
  ) as t(prod,bt,exp,qty,hpp,loc,suhu) loop
    insert into goods_receipts (supplier_id, no_surat_jalan_pemasok, tgl) values (sup1, 'SJP-'||p.bt, today_local()-12) returning id into gr;
    insert into goods_receipt_items (receipt_id,product_id,nomor_batch,tgl_kedaluwarsa,suhu_terima_c,location_id,qty_diterima_dasar)
      values (gr,p.prod,p.bt,today_local()+p.exp,p.suhu,p.loc,p.qty) returning id into gi;
    perform set_cost('receipt_item', gi, p.hpp);
    perform confirm_goods_receipt(gr);
  end loop;
  -- catch weight
  insert into goods_receipts (supplier_id, no_surat_jalan_pemasok, tgl) values (sup2,'SJP-UDG-01',today_local()-10) returning id into gr;
  insert into goods_receipt_items (receipt_id,product_id,nomor_batch,tgl_kedaluwarsa,suhu_terima_c,location_id,qty_diterima_dasar,berat_karton_gram)
    values (gr,pid_udg,'UDG-2411G',today_local()+14,-19.0,loc_b,6,array[10100,9800,10250,10000,9900,10150]) returning id into gi;
  perform set_cost('receipt_item', gi, 82000); perform confirm_goods_receipt(gr);
  insert into goods_receipts (supplier_id, no_surat_jalan_pemasok, tgl) values (sup3,'SJP-SPI-01',today_local()-9) returning id into gr;
  insert into goods_receipt_items (receipt_id,product_id,nomor_batch,tgl_kedaluwarsa,suhu_terima_c,location_id,qty_diterima_dasar,berat_karton_gram)
    values (gr,pid_sapi,'SPI-2411H',today_local()+60,-18.8,loc_a,5,array[12000,12300,11800,12100,12200]) returning id into gi;
  perform set_cost('receipt_item', gi, 98000); perform confirm_goods_receipt(gr);
  -- penerimaan draft (belum dikonfirmasi)
  insert into goods_receipts (supplier_id, no_surat_jalan_pemasok) values (sup1,'SJP-DRAFT-9') returning id into gr;
  insert into goods_receipt_items (receipt_id,product_id,nomor_batch,tgl_kedaluwarsa,suhu_terima_c,location_id,qty_diterima_dasar)
    values (gr,pid_nug,'NGT-2412A',today_local()+150,-19.0,loc_a,80);

  -- ===== Penjualan =====
  -- helper lokal: buat order, kirim, (picking), faktur
  -- O1: Mitra 99, lunas sebagian, jatuh tempo lewat
  perform set_config('request.jwt.claim.sub', u_s1::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c2,u_s1) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan) values (o,pid_nug,120,'pack',38500),(o,pid_dim,100,'pack',33000),(o,pid_sos,60,'pack',64000);
  perform submit_sales_order(o);
  perform set_config('request.jwt.claim.sub', u_gudang::text, false);
  select jsonb_agg(jsonb_build_object('order_item_id',s.order_item_id,'batch_id',s.batch_id,'qty_dasar',s.qty_dasar)) into picks
    from (select oi.id order_item_id, f.batch_id, f.qty_dasar from sales_order_items oi cross join lateral suggest_fefo_picks(oi.id) f where oi.order_id=o) s;
  dn := confirm_picks(o, picks);
  perform set_config('request.jwt.claim.sub', u_admin::text, false);
  inv := issue_invoice(dn);
  perform set_config('request.jwt.claim.sub', u_keu::text, false);
  perform record_payment(c2, today_local()-8, 'transfer', 6000000, jsonb_build_array(jsonb_build_object('invoice_id',inv,'jumlah',6000000)));
  set session_replication_role = replica;
  update sales_orders set tgl = today_local()-35 where id=o; update invoices set tgl = today_local()-35, jatuh_tempo = today_local()-5 where id=inv;
  set session_replication_role = origin;

  -- O2: Toko Berkah, belum bayar, lewat 20 hari
  perform set_config('request.jwt.claim.sub', u_s1::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c1,u_s1) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan) values (o,pid_bak,48,'pack',56000),(o,pid_ken,24,'pack',74000);
  perform submit_sales_order(o);
  perform set_config('request.jwt.claim.sub', u_gudang::text, false);
  select jsonb_agg(jsonb_build_object('order_item_id',s.order_item_id,'batch_id',s.batch_id,'qty_dasar',s.qty_dasar)) into picks
    from (select oi.id order_item_id, f.batch_id, f.qty_dasar from sales_order_items oi cross join lateral suggest_fefo_picks(oi.id) f where oi.order_id=o) s;
  dn := confirm_picks(o, picks);
  perform set_config('request.jwt.claim.sub', u_admin::text, false);
  inv := issue_invoice(dn);
  set session_replication_role = replica;
  update sales_orders set tgl = today_local()-34 where id=o; update invoices set tgl = today_local()-34, jatuh_tempo = today_local()-20 where id=inv;
  set session_replication_role = origin;

  -- O3: Resto Laut Biru (catch weight), lunas
  perform set_config('request.jwt.claim.sub', u_s2::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c4,u_s2) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan,estimasi_berat_gram) values (o,pid_udg,2,'kg',105000,20000),(o,pid_otk,10,'pack',49000,null);
  perform submit_sales_order(o);
  perform set_config('request.jwt.claim.sub', u_gudang::text, false);
  select array_agg(carton_id order by berat_gram) into carts from suggest_fefo_picks((select id from sales_order_items where order_id=o and product_id=pid_udg)) where carton_id is not null;
  select jsonb_agg(x) into picks from (
    select jsonb_build_object('order_item_id',(select id from sales_order_items where order_id=o and product_id=pid_udg),'batch_id',(select batch_id from batch_cartons where id=cid),'carton_id',cid,'berat_gram',(select berat_gram from batch_cartons where id=cid)+50) x from unnest(carts[1:2]) cid
    union all
    select jsonb_build_object('order_item_id',oi.id,'batch_id',f.batch_id,'qty_dasar',f.qty_dasar) from sales_order_items oi cross join lateral suggest_fefo_picks(oi.id) f where oi.order_id=o and oi.product_id=pid_otk) q;
  dn := confirm_picks(o, picks);
  perform set_config('request.jwt.claim.sub', u_admin::text, false);
  inv := issue_invoice(dn);
  perform set_config('request.jwt.claim.sub', u_keu::text, false);
  perform record_payment(c4, today_local()-3, 'transfer', (select total from invoices where id=inv), jsonb_build_array(jsonb_build_object('invoice_id',inv,'jumlah',(select total from invoices where id=inv))));
  set session_replication_role = replica;
  update sales_orders set tgl = today_local()-6 where id=o; update invoices set tgl = today_local()-6, jatuh_tempo = today_local()+8 where id=inv;
  set session_replication_role = origin;

  -- O4: Kedai Sinar Pagi, belum jatuh tempo (faktur terbit)
  perform set_config('request.jwt.claim.sub', u_s1::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c5,u_s1) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan) values (o,pid_sos,30,'pack',68000),(o,pid_otk,12,'pack',49000);
  perform submit_sales_order(o);
  perform set_config('request.jwt.claim.sub', u_gudang::text, false);
  select jsonb_agg(jsonb_build_object('order_item_id',s.order_item_id,'batch_id',s.batch_id,'qty_dasar',s.qty_dasar)) into picks
    from (select oi.id order_item_id, f.batch_id, f.qty_dasar from sales_order_items oi cross join lateral suggest_fefo_picks(oi.id) f where oi.order_id=o) s;
  dn := confirm_picks(o, picks);
  perform set_config('request.jwt.claim.sub', u_admin::text, false);
  inv := issue_invoice(dn);

  -- O5: Warung Bu Ratna, sudah di-picking belum difakturkan (surat jalan ada)
  perform set_config('request.jwt.claim.sub', u_s2::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c3,u_s2) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan) values (o,pid_nug,24,'pack',42000),(o,pid_dim,24,'pack',36000);
  perform submit_sales_order(o);
  perform set_config('request.jwt.claim.sub', u_gudang::text, false);
  select jsonb_agg(jsonb_build_object('order_item_id',s.order_item_id,'batch_id',s.batch_id,'qty_dasar',s.qty_dasar)) into picks
    from (select oi.id order_item_id, f.batch_id, f.qty_dasar from sales_order_items oi cross join lateral suggest_fefo_picks(oi.id) f where oi.order_id=o) s;
  dn := confirm_picks(o, picks);

  -- O6: Berkah, order disetujui siap di-picking
  perform set_config('request.jwt.claim.sub', u_s1::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c1,u_s1) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan) values (o,pid_nug,40,'pack',42000),(o,pid_dim,20,'pack',36000);
  perform submit_sales_order(o);
  -- O7: Resto Laut Biru melewati limit -> menunggu persetujuan kredit
  perform set_config('request.jwt.claim.sub', u_s2::text, false);
  insert into sales_orders (customer_id,sales_user_id) values (c4,u_s2) returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan,estimasi_berat_gram) values (o,pid_sapi,5,'kg',121000,60000),(o,pid_udg,3,'kg',105000,30000),(o,pid_otk,40,'pack',49000,null);
  perform submit_sales_order(o);
  -- O8: draft
  perform set_config('request.jwt.claim.sub', u_s1::text, false);
  insert into sales_orders (customer_id,sales_user_id,catatan) values (c5,u_s1,'Menunggu konfirmasi jumlah dari pelanggan') returning id into o;
  insert into sales_order_items (order_id,product_id,qty_dasar,pricing_unit,harga_satuan) values (o,pid_nug,30,'pack',42000);

  -- ===== Biaya =====
  perform set_config('request.jwt.claim.sub', u_keu::text, false);
  insert into expenses (category_id,tgl,jumlah,catatan) select id, today_local()-5, 3150000, 'BBM dan ongkos kirim minggu ini' from expense_categories where nama='BBM';
  insert into expenses (category_id,tgl,jumlah,catatan) select id, today_local()-4, 2400000, 'Tagihan listrik cold storage' from expense_categories where nama='Listrik freezer';
  insert into expenses (category_id,tgl,jumlah,catatan) select id, today_local()-2, 1250000, 'Gaji sopir harian' from expense_categories where nama='Gaji';
  insert into expenses (category_id,tgl,jumlah,catatan) select id, today_local()-1, 900000, 'Servis kompresor freezer B' from expense_categories where nama='Perawatan';
end $$;

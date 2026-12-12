-- Uji ubah harga per transaksi. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
create schema tst5;
grant usage on schema tst5 to authenticated;
create function tst5.fails(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return false; exception when others then return true; end $$;
create function tst5.ok(p boolean, p_label text) returns void language plpgsql as $$ begin if not coalesce(p, false) then raise exception 'GAGAL: %', p_label; end if; end $$;
create function tst5.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tst5.as_su() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
grant execute on all functions in schema tst5 to authenticated;

do $$
declare
  u_admin uuid := '00000000-0000-0000-0000-0000000000d2'; u_sales uuid := '00000000-0000-0000-0000-0000000000d4';
  p uuid; pl uuid; c uuid; o1 uuid; o2 uuid; o3 uuid; oi uuid; st text;
begin
  insert into auth.users (id, email) values (u_admin,'a5@t'),(u_sales,'s5@t');
  insert into profiles (user_id, nama, peran) values (u_admin,'Admin 5','admin'),(u_sales,'Sales 5','sales');
  select id into pl from price_lists where nama = 'Agen';
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI5-NGT','Nugget UJI5','fixed','pack','pack') returning id into p;
  insert into brands (nama) values ('Merek UJI05'); insert into product_brands (product_id, brand_id) select id, (select id from brands where nama = 'Merek UJI05') from products where sku like 'UJI5-%';
  insert into price_list_items (price_list_id, product_id, harga) values (pl, p, 100000);
  insert into customers (nama, price_list_id, sales_user_id, limit_kredit, tempo_hari) values ('Pelanggan UJI5', pl, u_sales, 0, 7) returning id into c;
  update settings set batas_diskon_persen = 5;

  perform tst5.as_user(u_sales);
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o1;
  -- Harga sesuai standar: standar tercatat, tanpa alasan
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (o1, p, 1, 'pack', 100000) returning id into oi;
  perform tst5.ok((select harga_standar from sales_order_items where id = oi) = 100000, 'harga standar dicatat database');
  -- Klien tidak bisa memalsukan harga standar
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, harga_standar, alasan_harga) values (o1, p, 2, 'pack', 97000, 97000, 'nego pelanggan') returning id into oi;
  perform tst5.ok((select harga_standar from sales_order_items where id = oi) = 100000, 'harga standar kiriman klien diabaikan');
  perform tst5.ok((select alasan_harga from sales_order_items where id = oi) = 'nego pelanggan', 'alasan tersimpan');
  -- Harga beda tanpa alasan ditolak
  perform tst5.ok(tst5.fails(format('insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan) values (%L, %L, 1, ''pack'', 90000)', o1, p)), 'harga beda tanpa alasan ditolak');
  perform tst5.ok(tst5.fails(format('insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, alasan_harga) values (%L, %L, 1, ''pack'', 90000, ''ab'')', o1, p)), 'alasan terlalu pendek ditolak');
  -- Alasan diabaikan bila harga sama dengan standar
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, alasan_harga) values (o1, p, 1, 'pack', 100000, 'tidak perlu') returning id into oi;
  perform tst5.ok((select alasan_harga from sales_order_items where id = oi) is null, 'alasan dikosongkan bila harga standar');
  -- Diskon 3% (di bawah batas 5%): langsung disetujui
  perform tst5.ok(submit_sales_order(o1) = 'disetujui', 'diskon kecil tidak butuh persetujuan');

  -- Diskon 10% oleh sales: menunggu persetujuan
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o2;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, alasan_harga) values (o2, p, 1, 'pack', 90000, 'pelanggan lama minta diskon');
  st := submit_sales_order(o2);
  perform tst5.ok(st = 'menunggu_persetujuan', 'diskon besar oleh sales menunggu persetujuan: ' || st);
  perform tst5.ok((select flag_kredit from sales_orders where id = o2), 'order ditandai');
  perform tst5.ok((select alasan_flag from sales_orders where id = o2) like '%di bawah harga standar%', 'alasan flag menyebut harga standar');

  -- Harga lebih tinggi dari standar tidak butuh persetujuan (tetap perlu alasan)
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o3;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, alasan_harga) values (o3, p, 1, 'pack', 110000, 'ongkos kirim jauh');
  perform tst5.ok(submit_sales_order(o3) = 'disetujui', 'harga di atas standar langsung disetujui');

  -- Admin boleh memberi diskon besar tanpa persetujuan lain
  perform tst5.as_user(u_admin);
  insert into sales_orders (customer_id, sales_user_id) values (c, u_sales) returning id into o1;
  insert into sales_order_items (order_id, product_id, qty_dasar, pricing_unit, harga_satuan, alasan_harga) values (o1, p, 1, 'pack', 80000, 'harga proyek khusus');
  perform tst5.ok(submit_sales_order(o1) = 'disetujui', 'diskon besar oleh admin langsung disetujui');
  perform tst5.as_su();
  -- Perubahan tercatat di audit
  perform tst5.ok((select count(*) from audit_log where tabel = 'sales_order_items') > 0, 'perubahan item tercatat di audit_log');
  raise notice 'OK: uji ubah harga lulus';
end $$;
rollback;

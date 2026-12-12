-- Uji proyek / lokasi pelanggan. Dijalankan dalam transaksi lalu di-ROLLBACK.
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
  u_owner uuid := '00000000-0000-0000-0000-0000000000b1'; u_admin uuid := '00000000-0000-0000-0000-0000000000b2';
  u_gudang uuid := '00000000-0000-0000-0000-0000000000b3'; u_sales1 uuid := '00000000-0000-0000-0000-0000000000b4';
  u_sales2 uuid := '00000000-0000-0000-0000-0000000000b5'; u_keu uuid := '00000000-0000-0000-0000-0000000000b6';
  c1 uuid; c2 uuid; s1 uuid; s2 uuid; sb uuid; o1 uuid; o2 uuid; dn uuid; inv uuid; ctx jsonb;
begin
  insert into auth.users (id, email) values (u_owner,'o3@t'),(u_admin,'a3@t'),(u_gudang,'g3@t'),(u_sales1,'s13@t'),(u_sales2,'s23@t'),(u_keu,'k3@t');
  insert into profiles (user_id, nama, peran) values (u_owner,'Owner P','owner'),(u_admin,'Admin P','admin'),(u_gudang,'Gudang P','gudang'),
    (u_sales1,'Sales1 P','sales'),(u_sales2,'Sales2 P','sales'),(u_keu,'Keuangan P','keuangan');
  insert into customers (nama, sales_user_id, tempo_hari) values ('Induk A UJI', u_sales1, 14) returning id into c1;
  insert into customers (nama, sales_user_id, tempo_hari) values ('Induk B UJI', u_sales2, 14) returning id into c2;

  -- ===== Hak akses =====
  perform tst3.as_user(u_admin);
  insert into customer_sites (customer_id, nama, alamat) values (c1, 'Proyek BBE', 'Jl. Contoh 1') returning id into s1;
  insert into customer_sites (customer_id, nama) values (c1, 'Proyek MUTU') returning id into s2;
  insert into customer_sites (customer_id, nama) values (c2, 'Proyek Lain') returning id into sb;
  perform tst3.ok(tst3.fails(format('insert into customer_sites (customer_id, nama) values (%L, %L)', c1, 'proyek bbe')), 'nama proyek kembar (tanpa beda huruf) ditolak');
  perform tst3.ok(tst3.fails(format('insert into customer_sites (customer_id, nama) values (%L, %L)', c1, 'A')), 'nama proyek terlalu pendek ditolak');
  perform tst3.as_user(u_gudang);
  perform tst3.ok((select count(*) from customer_sites) = 3, 'gudang boleh melihat proyek');
  perform tst3.ok(tst3.fails(format('insert into customer_sites (customer_id, nama) values (%L, %L)', c1, 'Gudang Coba')), 'gudang tidak bisa menambah proyek');
  perform tst3.as_user(u_keu);
  update customer_sites set nama = 'Ubah' where id = s1;
  perform tst3.as_su();
  perform tst3.ok((select nama from customer_sites where id = s1) = 'Proyek BBE', 'keuangan tidak bisa mengubah proyek');
  perform tst3.as_user(u_keu);
  perform tst3.as_user(u_sales1);
  perform tst3.ok((select count(*) from customer_sites) = 2, 'sales1 hanya melihat proyek pelanggannya');
  perform tst3.ok(tst3.fails(format('insert into customer_sites (customer_id, nama) values (%L, %L)', c1, 'Sales Coba')), 'sales tidak bisa menambah proyek');
  perform tst3.as_user(u_sales2);
  perform tst3.ok((select count(*) from customer_sites) = 1, 'sales2 hanya melihat proyek pelanggannya');
  perform tst3.as_su();

  -- ===== Proyek harus milik pelanggan yang sama =====
  perform tst3.as_user(u_sales1);
  insert into sales_orders (customer_id, sales_user_id, site_id) values (c1, u_sales1, s1) returning id into o1;
  insert into sales_orders (customer_id, sales_user_id) values (c1, u_sales1) returning id into o2;
  perform tst3.ok(tst3.fails(format('insert into sales_orders (customer_id, sales_user_id, site_id) values (%L, %L, %L)', c1, u_sales1, sb)), 'proyek milik pelanggan lain ditolak pada order');
  perform tst3.as_su();
  perform tst3.ok((select site_id from sales_orders where id = o1) = s1, 'order menyimpan proyek');
  perform tst3.ok((select site_id from sales_orders where id = o2) is null, 'proyek pada order bersifat opsional');

  -- ===== Surat jalan dan faktur mewarisi proyek =====
  insert into delivery_notes (nomor, order_id, customer_id, tgl) values ('SJ-UJI-1', o1, c1, today_local()) returning id into dn;
  perform tst3.ok((select site_id from delivery_notes where id = dn) = s1, 'surat jalan mewarisi proyek order');
  insert into invoices (nomor, customer_id, order_id, delivery_note_id, tgl, jatuh_tempo, subtotal, total, status)
    values ('FK-UJI-1', c1, o1, dn, today_local(), today_local() - 3, 1000000, 1000000, 'terbit') returning id into inv;
  perform tst3.ok((select site_id from invoices where id = inv) = s1, 'faktur mewarisi proyek order');
  perform tst3.ok(tst3.fails(format('insert into invoices (nomor, customer_id, tgl, jatuh_tempo, subtotal, total, status, site_id) values (''FK-UJI-X'', %L, today_local(), today_local(), 1, 1, ''terbit'', %L)', c1, sb)), 'faktur dengan proyek pelanggan lain ditolak');

  -- ===== View saldo dan konteks pengingat =====
  perform tst3.ok((select site_id from v_invoice_balance where invoice_id = inv) = s1, 'v_invoice_balance membawa site_id');
  perform tst3.as_user(u_admin);
  ctx := build_reminder_context(c1);
  perform tst3.ok(ctx->'faktur'->0->>'proyek' = 'Proyek BBE', 'konteks pengingat membawa nama proyek');
  perform tst3.ok((ctx->>'total_sisa')::bigint = 1000000, 'total sisa pengingat tetap per pelanggan induk');
  perform tst3.as_su();

  -- ===== Proyek yang sudah dipakai tidak bisa dihapus, hanya dinonaktifkan =====
  perform tst3.ok(tst3.fails(format('delete from customer_sites where id = %L', s1)), 'proyek yang dipakai dokumen tidak bisa dihapus');
  update customer_sites set aktif = false where id = s1;
  perform tst3.ok((select aktif from customer_sites where id = s1) = false, 'proyek bisa dinonaktifkan');

  raise notice 'OK: uji proyek pelanggan lulus';
end $$;
rollback;

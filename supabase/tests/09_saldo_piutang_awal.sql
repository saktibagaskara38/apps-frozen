-- Uji saldo piutang awal. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
do $$
declare
  u_keu uuid := '00000000-0000-0000-0000-0000000000b6'; u_sales uuid := '00000000-0000-0000-0000-0000000000b4'; u_gudang uuid := '00000000-0000-0000-0000-0000000000b5';
  c uuid; c2 uuid; site uuid; inv uuid; pay uuid; prod uuid; n int; v_sisa bigint; v_omzet bigint; v_lama bigint;
begin
  insert into auth.users (id, email) values (u_keu,'k9@t'),(u_sales,'s9@t'),(u_gudang,'g9@t');
  insert into profiles (user_id, nama, peran) values (u_keu,'Keu 9','keuangan'),(u_sales,'Sales 9','sales'),(u_gudang,'Gudang 9','gudang');
  insert into customers (nama, sales_user_id, tempo_hari) values ('Pelanggan SA UJI', u_sales, 14) returning id into c;
  insert into customers (nama, sales_user_id, tempo_hari) values ('Pelanggan SA UJI 2', u_sales, 14) returning id into c2;
  insert into customer_sites (customer_id, nama) values (c, 'Proyek SA') returning id into site;
  select coalesce(sum(p.omzet),0) into v_lama from v_sales_profit p;

  perform set_config('request.jwt.claim.sub', u_gudang::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_gudang, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform catat_saldo_piutang_awal(c, 1000000, today_local() - 30); raise exception 'GAGAL: gudang bisa mencatat saldo awal';
  exception when insufficient_privilege or raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;

  perform set_config('request.jwt.claim.sub', u_keu::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_keu, 'role', 'authenticated')::text, true);
  begin perform catat_saldo_piutang_awal(c, 0, today_local()); raise exception 'GAGAL: jumlah 0 diterima';
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;
  begin perform catat_saldo_piutang_awal(c, 1000, today_local() + 5); raise exception 'GAGAL: tanggal masa depan diterima';
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;
  begin perform catat_saldo_piutang_awal(c2, 1000, today_local() - 5, null, null, site); raise exception 'GAGAL: proyek pelanggan lain diterima';
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;

  inv := catat_saldo_piutang_awal(c, 1220000, today_local() - 60, null, null, site);
  select b.sisa into v_sisa from v_invoice_balance b where b.invoice_id = inv;
  if v_sisa <> 1220000 then raise exception 'GAGAL: sisa saldo awal salah (%)', v_sisa; end if;
  if (select jatuh_tempo from invoices where id = inv) <> today_local() - 60 + 14 then raise exception 'GAGAL: jatuh tempo bawaan salah'; end if;
  if not (select saldo_awal from v_invoice_balance where invoice_id = inv) then raise exception 'GAGAL: penanda saldo awal hilang'; end if;
  select count(*) into n from v_receivable_aging where customer_id = c and total_sisa = 1220000;
  if n <> 1 then raise exception 'GAGAL: saldo awal tidak muncul di umur piutang'; end if;

  -- tidak masuk omzet
  select coalesce(sum(p.omzet),0) into v_omzet from v_sales_profit p;
  if v_omzet <> v_lama then raise exception 'GAGAL: saldo awal masuk omzet'; end if;

  -- tidak boleh punya item
  reset role;
  insert into products (sku, nama, tracking, base_uom, pricing_unit) values ('UJI9-X','Produk UJI9','fixed','pack','pack') returning id into prod;
  insert into brands (nama) values ('Merek UJI09'); insert into product_brands (product_id, brand_id) select id, (select id from brands where nama = 'Merek UJI09') from products where sku like 'UJI9-%';
  begin insert into invoice_items (invoice_id, product_id, deskripsi, qty_dasar, pricing_unit, harga_satuan, jumlah)
    values (inv, prod, 'x', 1, 'pack', 1, 1); raise exception 'GAGAL: item pada faktur saldo awal diterima';
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;

  -- bayar sebagian
  perform set_config('request.jwt.claim.sub', u_keu::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_keu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  pay := record_payment(c, today_local(), 'transfer', 220000, jsonb_build_array(jsonb_build_object('invoice_id', inv, 'jumlah', 220000)));
  select b.sisa into v_sisa from v_invoice_balance b where invoice_id = inv;
  if v_sisa <> 1000000 then raise exception 'GAGAL: sisa setelah bayar salah (%)', v_sisa; end if;
  reset role;
  raise notice 'OK: uji saldo piutang awal lulus';
end $$;
rollback;

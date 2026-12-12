-- Uji sewa storage dan ekspedisi. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
do $$
declare
  u_keu uuid := '00000000-0000-0000-0000-0000000000c6'; u_admin uuid := '00000000-0000-0000-0000-0000000000c2'; u_sales uuid := '00000000-0000-0000-0000-0000000000c4'; u_gudang uuid := '00000000-0000-0000-0000-0000000000c5';
  c uuid; k uuid; k2 uuid; b uuid; t uuid; v uuid; inv uuid; n int; v_tot bigint; v_pend bigint; v_biaya bigint; v_omzet0 bigint;
begin
  insert into auth.users (id, email) values (u_keu,'k10@t'),(u_admin,'a10@t'),(u_sales,'s10@t'),(u_gudang,'g10@t');
  insert into profiles (user_id, nama, peran) values (u_keu,'Keu 10','keuangan'),(u_admin,'Admin 10','admin'),(u_sales,'Sales 10','sales'),(u_gudang,'Gudang 10','gudang');
  insert into customers (nama, sales_user_id, tempo_hari) values ('Pelanggan JASA UJI', u_sales, 14) returning id into c;
  insert into vehicles (nama) values ('Truk UJI10') returning id into v;

  perform set_config('request.jwt.claim.sub', u_gudang::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_gudang, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform catat_trip_ekspedisi(c, today_local(), 'A', 'B', null, null, 1000000); raise exception 'GAGAL: gudang bisa mencatat trip';
  exception when insufficient_privilege or raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;
  select count(*) into n from v_service_profit; if n <> 0 then raise exception 'GAGAL: gudang melihat pendapatan jasa'; end if;

  perform set_config('request.jwt.claim.sub', u_keu::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_keu, 'role', 'authenticated')::text, true);
  -- kontrak campuran: tetap 2.000.000 + 500/kg
  insert into storage_contracts (customer_id, nama, tarif_tetap, satuan, tarif_per_satuan) values (c, 'Cold storage UJI', 2000000, 'kg', 500) returning id into k;
  begin insert into storage_contracts (customer_id, nama, tarif_tetap, tarif_per_satuan) values (c, 'Kosong', 0, 0); raise exception 'GAGAL: kontrak tanpa tarif diterima';
  exception when check_violation then null; end;

  b := terbit_tagihan_sewa(k, date '2026-03-17', 1000);
  select total, invoice_id into v_tot, inv from storage_bills where id = b;
  if v_tot <> 2500000 then raise exception 'GAGAL: total sewa salah (%)', v_tot; end if;
  if (select periode from storage_bills where id = b) <> date '2026-03-01' then raise exception 'GAGAL: periode harus awal bulan'; end if;
  if (select sisa from v_invoice_balance where invoice_id = inv) <> 2500000 then raise exception 'GAGAL: sewa tidak masuk piutang'; end if;
  begin perform terbit_tagihan_sewa(k, date '2026-03-01', 10); raise exception 'GAGAL: periode kembar diterima';
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;
  perform terbit_tagihan_sewa(k, date '2026-04-01', 0);

  -- trip: tagihan 3.000.000, biaya 1.9 juta
  t := catat_trip_ekspedisi(c, today_local(), 'Balikpapan', 'Samarinda', v, 'Pak Sopir', 3000000, 800000, 700000, 200000, 200000);
  select invoice_id into inv from transport_trips where id = t;
  select sum(pendapatan), sum(biaya_langsung) into v_pend, v_biaya from v_service_profit where jenis = 'ekspedisi';
  if v_pend <> 3000000 or v_biaya <> 1900000 then raise exception 'GAGAL: laba trip salah (% / %)', v_pend, v_biaya; end if;
  update transport_trips set bbm = 600000 where id = t;
  begin update transport_trips set tagihan = 1 where id = t; raise exception 'GAGAL: tagihan trip bisa diubah';
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;

  -- admin boleh menerbitkan tagihan, tapi tidak boleh mengubah kontrak
  perform set_config('request.jwt.claim.sub', u_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  perform terbit_tagihan_sewa(k, date '2026-05-01', 10);
  begin insert into storage_contracts (customer_id, nama, tarif_tetap) values (c, 'Admin UJI', 1000); raise exception 'GAGAL: admin bisa membuat kontrak';
  exception when insufficient_privilege then null; end;

  -- batal faktur trip: keluar dari pendapatan, periode sewa bisa ditagih ulang
  perform cancel_document('faktur', inv, 'Salah catat uji');
  select count(*) into n from v_service_profit where invoice_id = inv; if n <> 0 then raise exception 'GAGAL: trip batal masih dihitung'; end if;
  select invoice_id into inv from storage_bills where id = b;
  perform cancel_document('faktur', inv, 'Ditagih ulang uji');
  perform terbit_tagihan_sewa(k, date '2026-03-01', 1200);

  perform set_config('request.jwt.claim.sub', u_sales::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_sales, 'role', 'authenticated')::text, true);
  select count(*) into n from storage_contracts; if n <> 0 then raise exception 'GAGAL: sales melihat kontrak'; end if;
  select count(*) into n from transport_trips; if n <> 0 then raise exception 'GAGAL: sales melihat trip'; end if;
  reset role;
  begin insert into invoice_items (invoice_id, product_id, deskripsi, qty_dasar, pricing_unit, harga_satuan, jumlah)
    select inv, id, 'x', 1, 'pack', 1, 1 from products limit 1; if found then raise exception 'GAGAL: item pada faktur jasa diterima'; end if;
  exception when raise_exception then if sqlerrm like 'GAGAL%' then raise; end if; end;
  raise notice 'OK: uji sewa dan ekspedisi lulus';
end $$;
rollback;

-- Uji biaya kendaraan, prive, dan penerima. Dijalankan dalam transaksi lalu di-ROLLBACK.
begin;
do $$
declare
  u_owner uuid := '00000000-0000-0000-0000-0000000000a1'; u_keu uuid := '00000000-0000-0000-0000-0000000000a6'; u_admin uuid := '00000000-0000-0000-0000-0000000000a2'; u_sales uuid := '00000000-0000-0000-0000-0000000000a4';
  v uuid; k_bbm uuid; k_prive uuid; n int;
begin
  insert into auth.users (id, email) values (u_owner,'o8@t'),(u_keu,'k8@t'),(u_admin,'a8@t'),(u_sales,'s8@t');
  insert into profiles (user_id, nama, peran) values (u_owner,'Owner 8','owner'),(u_keu,'Keu 8','keuangan'),(u_admin,'Admin 8','admin'),(u_sales,'Sales 8','sales');
  select id into k_bbm from expense_categories where nama = 'BBM';
  select id into k_prive from expense_categories where nama = 'Prive';
  if (select jenis from expense_categories where id = k_prive) <> 'prive' then raise exception 'GAGAL: kategori Prive harus berjenis prive'; end if;
  if (select jenis from expense_categories where id = k_bbm) <> 'operasional' then raise exception 'GAGAL: BBM harus operasional'; end if;

  perform set_config('request.jwt.claim.sub', u_keu::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_keu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into vehicles (nama, plat) values ('Truk Box', 'KT 1234 AB') returning id into v;
  insert into expenses (category_id, tgl, jumlah, vehicle_id) values (k_bbm, today_local(), 500000, v);
  insert into expenses (category_id, tgl, jumlah, penerima) values (k_prive, today_local(), 2000000, 'Pak Owner');
  begin insert into vehicles (nama) values ('truk box'); raise exception 'GAGAL: nama kendaraan kembar diterima';
  exception when unique_violation then null; end;
  begin insert into expenses (category_id, tgl, jumlah, penerima) values (k_bbm, today_local(), 1000, 'x'); raise exception 'GAGAL: penerima 1 huruf diterima';
  exception when check_violation then null; end;

  perform set_config('request.jwt.claim.sub', u_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  select count(*) into n from vehicles; if n <> 1 then raise exception 'GAGAL: admin harus bisa melihat kendaraan'; end if;
  begin insert into vehicles (nama) values ('Motor Antar'); raise exception 'GAGAL: admin bisa menambah kendaraan';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', u_sales::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_sales, 'role', 'authenticated')::text, true);
  select count(*) into n from vehicles; if n <> 0 then raise exception 'GAGAL: sales tidak boleh melihat kendaraan'; end if;
  reset role;
  begin delete from vehicles where id = v; raise exception 'GAGAL: kendaraan yang dipakai biaya terhapus';
  exception when foreign_key_violation then null; end;
  raise notice 'OK: uji biaya kendaraan dan prive lulus';
end $$;
rollback;

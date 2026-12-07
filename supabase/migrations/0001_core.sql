-- 0001: enum, pengguna, pengaturan, fungsi bantu, audit log
create type user_role as enum ('owner','admin','gudang','sales','keuangan');
create type tracking_type as enum ('fixed','catch_weight');
create type pricing_unit_t as enum ('pack','karton','kg');
create type batch_status as enum ('aktif','karantina','habis','dibuang');
create type movement_type as enum ('terima','jual','retur_jual','retur_beli','pindah','penyesuaian','buang');
create type carton_status as enum ('tersedia','terjual','dibuang');
create type location_type as enum ('normal','karantina');
create type po_status as enum ('draft','dipesan','sebagian','selesai','batal');
create type receipt_status as enum ('draft','terkonfirmasi','batal');
create type kondisi_kemasan as enum ('baik','rusak');
create type order_status as enum ('draft','menunggu_persetujuan','disetujui','dipick','selesai','batal');
create type invoice_status as enum ('draft','terbit','lunas','batal');
create type doc_status as enum ('aktif','batal');
create type payment_method as enum ('tunai','transfer');
create type return_reason as enum ('rusak','mencair','salah_kirim','kedaluwarsa');
create type return_fate as enum ('kembali_stok','karantina','dibuang');
create type customer_type as enum ('reseller','agen','restoran','kafe','toko','katering','lainnya');
create type document_type as enum ('po','penerimaan','order','surat_jalan','faktur','pembayaran','credit_note');

create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create function set_created_by() returns trigger language plpgsql as $$
begin new.created_by := coalesce(new.created_by, auth.uid()); return new; end $$;

create table profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  nama text not null,
  peran user_role not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

create function auth_role() returns user_role language sql stable security definer set search_path = public as $$
  select peran from profiles where user_id = auth.uid() and aktif
$$;

create function require_role(variadic p user_role[]) returns void language plpgsql stable security definer set search_path = public as $$
declare r user_role := auth_role();
begin
  if r is null or not (r = any(p)) then
    raise exception 'Anda tidak berhak melakukan aksi ini' using errcode = '42501';
  end if;
end $$;

create table settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  nama_usaha text not null default 'Nama Usaha',
  alamat text not null default '',
  telp text not null default '',
  logo_url text,
  is_pkp boolean not null default false,
  npwp text,
  tarif_ppn_persen integer not null default 12 check (tarif_ppn_persen >= 0),
  dpp_faktor_pembilang integer not null default 11 check (dpp_faktor_pembilang > 0),
  dpp_faktor_penyebut integer not null default 12 check (dpp_faktor_penyebut > 0),
  tarif_pph_final_permil integer not null default 5 check (tarif_pph_final_permil >= 0), -- 5 permil = 0,5%
  timezone text not null default 'Asia/Jakarta',
  ambang_umur_kuning_hari integer not null default 30,
  ambang_umur_merah_hari integer not null default 14,
  ambang_tunggakan_hari integer not null default 14,
  suhu_maks_terima_c numeric(4,1) not null default -18.0,
  info_pembayaran text not null default '',
  prefix_po text not null default 'PO',
  prefix_penerimaan text not null default 'GR',
  prefix_order text not null default 'SO',
  prefix_surat_jalan text not null default 'SJ',
  prefix_faktur text not null default 'FKT',
  prefix_pembayaran text not null default 'KWT',
  prefix_credit_note text not null default 'CN',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (ambang_umur_merah_hari <= ambang_umur_kuning_hari)
);

create function today_local() returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select timezone from settings limit 1), 'Asia/Jakarta'))::date
$$;

create table document_sequences (
  id uuid primary key default gen_random_uuid(),
  doc_type document_type not null,
  tahun integer not null,
  last_value bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (doc_type, tahun)
);

-- Penomoran atomik tanpa celah: kenaikan ikut batal bila transaksi pemanggil batal.
create function next_document_number(p_type document_type) returns text
language plpgsql security definer set search_path = public as $$
declare s settings; v_year integer := extract(year from today_local()); v_n bigint; v_prefix text;
begin
  select * into s from settings limit 1;
  v_prefix := case p_type
    when 'po' then s.prefix_po when 'penerimaan' then s.prefix_penerimaan when 'order' then s.prefix_order
    when 'surat_jalan' then s.prefix_surat_jalan when 'faktur' then s.prefix_faktur
    when 'pembayaran' then s.prefix_pembayaran when 'credit_note' then s.prefix_credit_note end;
  insert into document_sequences (doc_type, tahun, last_value) values (p_type, v_year, 1)
  on conflict (doc_type, tahun) do update set last_value = document_sequences.last_value + 1, updated_at = now()
  returning last_value into v_n;
  return v_prefix || '/' || v_year || '/' || lpad(v_n::text, 5, '0');
end $$;

create table audit_log (
  id uuid primary key default gen_random_uuid(),
  tabel text not null,
  record_id uuid,
  aksi text not null,
  user_id uuid,
  waktu timestamptz not null default now(),
  perubahan jsonb
);
create index on audit_log (tabel, record_id);
create index on audit_log (waktu desc);

create function audit_trigger() returns trigger language plpgsql security definer set search_path = public as $$
declare v_old jsonb; v_new jsonb; v_diff jsonb; v_id uuid;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new); v_id := (v_new->>'id')::uuid; v_diff := v_new;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old); v_new := to_jsonb(new); v_id := (v_new->>'id')::uuid;
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('lama', v_old->n.key, 'baru', n.value)), '{}'::jsonb)
      into v_diff from jsonb_each(v_new) n where n.key <> 'updated_at' and v_old->n.key is distinct from n.value;
    if v_diff = '{}'::jsonb then return new; end if;
  else
    v_old := to_jsonb(old); v_id := (v_old->>'id')::uuid; v_diff := v_old;
  end if;
  insert into audit_log (tabel, record_id, aksi, user_id, perubahan) values (tg_table_name, v_id, tg_op, auth.uid(), v_diff);
  return coalesce(new, old);
end $$;

create function forbid_change() returns trigger language plpgsql as $$
begin raise exception 'Tabel % tidak boleh diubah atau dihapus (hanya tambah). Lakukan koreksi dengan catatan pembalik.', tg_table_name using errcode = '42501'; end $$;

create trigger audit_log_immutable before update or delete on audit_log for each row execute function forbid_change();

-- Memasang pemicu standar (updated_at, created_by, audit) pada sebuah tabel
create function attach_standard_triggers(p_table regclass) returns void language plpgsql as $$
declare n text := (select relname from pg_class where oid = p_table);
begin
  execute format('create trigger %I before update on %s for each row execute function set_updated_at()', n || '_upd', p_table);
  execute format('create trigger %I before insert on %s for each row execute function set_created_by()', n || '_cby', p_table);
  execute format('create trigger %I after insert or update or delete on %s for each row execute function audit_trigger()', n || '_aud', p_table);
end $$;

select attach_standard_triggers('profiles');
select attach_standard_triggers('settings');

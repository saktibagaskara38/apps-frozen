-- 0011: proyek / lokasi pelanggan
-- Satu pelanggan induk boleh punya beberapa proyek atau lokasi (misalnya "BBE", "MUTU"). Limit kredit, tempo, harga,
-- dan piutang tetap di pelanggan induk. Order, surat jalan, dan faktur hanya mencatat proyek mana yang dituju.
create table customer_sites (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  nama text not null check (char_length(btrim(nama)) between 2 and 80),
  alamat text,
  aktif boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid,
  unique (id, customer_id));
create unique index customer_sites_nama_unik on customer_sites (customer_id, lower(btrim(nama)));
create index on customer_sites (customer_id);
select attach_standard_triggers('customer_sites');

-- Kolom proyek pada dokumen. Kunci tamu gabungan memastikan proyek memang milik pelanggan yang sama.
-- Bila site_id kosong, pemeriksaan dilewati (MATCH SIMPLE), jadi proyek tetap opsional.
alter table sales_orders add column site_id uuid, add constraint sales_orders_site_fkey foreign key (site_id, customer_id) references customer_sites (id, customer_id);
alter table delivery_notes add column site_id uuid, add constraint delivery_notes_site_fkey foreign key (site_id, customer_id) references customer_sites (id, customer_id);
alter table invoices add column site_id uuid, add constraint invoices_site_fkey foreign key (site_id, customer_id) references customer_sites (id, customer_id);
create index on sales_orders (site_id) where site_id is not null;
create index on invoices (site_id) where site_id is not null;

-- Surat jalan dan faktur mewarisi proyek dari order saat dibuat, tanpa mengubah fungsi confirm_picks / issue_invoice.
create function copy_site_from_order() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.site_id is null and new.order_id is not null then
    select site_id into new.site_id from sales_orders where id = new.order_id;
  end if;
  return new;
end $$;
create trigger delivery_notes_site before insert on delivery_notes for each row execute function copy_site_from_order();
create trigger invoices_site before insert on invoices for each row execute function copy_site_from_order();

-- View saldo faktur: tambah site_id di kolom paling akhir
create or replace view v_invoice_balance with (security_invoker = true) as
select i.id as invoice_id, i.nomor, i.customer_id, i.sales_user_id, i.tgl, i.jatuh_tempo, i.total, i.status,
  coalesce(a.dibayar, 0)::bigint as dibayar, coalesce(r.kredit, 0)::bigint as kredit_retur,
  (i.total - coalesce(a.dibayar, 0) - coalesce(r.kredit, 0))::bigint as sisa,
  (today_local() - i.jatuh_tempo) as hari_terlambat,
  i.site_id
from invoices i
left join lateral (select sum(pa.jumlah) dibayar from payment_allocations pa join payments p on p.id = pa.payment_id where pa.invoice_id = i.id and p.status = 'aktif') a on true
left join lateral (select sum(sr.total) kredit from sales_returns sr where sr.invoice_id = i.id and sr.status = 'aktif') r on true
where i.status in ('terbit','lunas');

-- Konteks pengingat: tiap faktur membawa nama proyeknya
create or replace function build_reminder_context(p_customer uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c customers; s settings; v_fak jsonb; v_total bigint; v_last timestamptz;
begin
  perform require_role('owner','admin','keuangan');
  select * into c from customers where id = p_customer;
  if not found then raise exception 'Pelanggan tidak ditemukan'; end if;
  select * into s from settings limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('invoice_id', b.invoice_id, 'nomor', b.nomor, 'tgl', b.tgl, 'jatuh_tempo', b.jatuh_tempo,
      'total', b.total, 'sudah_dibayar', b.total - b.sisa, 'sisa', b.sisa, 'hari_terlambat', b.hari_terlambat, 'proyek', b.proyek) order by b.jatuh_tempo, b.nomor), '[]'::jsonb),
    coalesce(sum(b.sisa), 0)
    into v_fak, v_total
  from (select i.id as invoice_id, i.nomor, i.tgl, i.jatuh_tempo, i.total, i.status, bi.sisa, bi.hari_terlambat, cs.nama as proyek
        from v_invoice_balance_internal bi join invoices i on i.id = bi.invoice_id
        left join customer_sites cs on cs.id = i.site_id
        where bi.customer_id = p_customer and bi.sisa > 0 and i.status = 'terbit') b;
  select max(dikonfirmasi_terkirim_at) into v_last from payment_reminders where customer_id = p_customer;
  return jsonb_build_object(
    'pelanggan', jsonb_build_object('id', c.id, 'nama', c.nama, 'wa_nomor', c.wa_nomor, 'boleh_diingatkan', c.boleh_diingatkan),
    'usaha', jsonb_build_object('nama_usaha', s.nama_usaha, 'info_pembayaran', s.info_pembayaran),
    'faktur', v_fak, 'total_sisa', v_total, 'terakhir_diingatkan', v_last);
end $$;

-- Hak akses: owner dan admin mengelola; peran lain hanya melihat (sales hanya pelanggan miliknya lewat RLS pelanggan)
alter table customer_sites enable row level security;
create policy customer_sites_sel on customer_sites for select to authenticated
  using (has_role('owner','admin','keuangan','gudang') or (has_role('sales') and exists (select 1 from customers c where c.id = customer_id)));
create policy customer_sites_mod on customer_sites for all to authenticated
  using (has_role('owner','admin')) with check (has_role('owner','admin'));
grant select, insert, update, delete on customer_sites to authenticated;

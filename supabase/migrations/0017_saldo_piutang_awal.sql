-- Saldo piutang awal: tagihan pelanggan sebelum aplikasi dipakai.
-- Berupa faktur tanpa item, ditandai saldo_awal. Ikut piutang, umur piutang, pembayaran, dan pengingat,
-- tetapi tidak masuk omzet/laba (v_sales_profit hanya membaca invoice_items) dan tidak berPPN.
alter table invoices add column saldo_awal boolean not null default false;

create function catat_saldo_piutang_awal(p_customer uuid, p_jumlah bigint, p_tgl date, p_jatuh_tempo date default null, p_catatan text default null, p_site uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; c customers; v_tgl date := coalesce(p_tgl, today_local());
begin
  perform require_role('owner','admin','keuangan');
  select * into c from customers where id = p_customer;
  if not found then raise exception 'Pelanggan tidak ditemukan'; end if;
  if p_jumlah is null or p_jumlah <= 0 then raise exception 'Jumlah saldo awal harus lebih dari 0'; end if;
  if v_tgl > today_local() then raise exception 'Tanggal saldo awal tidak boleh di masa depan'; end if;
  if p_jatuh_tempo is not null and p_jatuh_tempo < v_tgl then raise exception 'Jatuh tempo tidak boleh sebelum tanggal saldo'; end if;
  if p_site is not null and not exists (select 1 from customer_sites where id = p_site and customer_id = p_customer) then
    raise exception 'Proyek bukan milik pelanggan ini'; end if;
  insert into invoices (nomor, customer_id, sales_user_id, tgl, jatuh_tempo, subtotal, dpp, ppn, total, is_pkp, status, catatan, saldo_awal, site_id)
    values (next_document_number('faktur'), p_customer, c.sales_user_id, v_tgl, coalesce(p_jatuh_tempo, v_tgl + c.tempo_hari),
      p_jumlah, 0, 0, p_jumlah, false, 'terbit', coalesce(nullif(btrim(p_catatan), ''), 'Saldo piutang awal'), true, p_site)
    returning id into v_id;
  return v_id;
end $$;
revoke all on function catat_saldo_piutang_awal(uuid, bigint, date, date, text, uuid) from public;
grant execute on function catat_saldo_piutang_awal(uuid, bigint, date, date, text, uuid) to authenticated;

-- Faktur saldo awal tidak boleh punya item (kalau ada, omzet dan laba ikut terhitung).
create function forbid_item_saldo_awal() returns trigger language plpgsql as $$
begin
  if exists (select 1 from invoices where id = new.invoice_id and saldo_awal) then
    raise exception 'Faktur saldo awal tidak boleh memiliki item';
  end if;
  return new;
end $$;
create trigger invoice_items_no_saldo_awal before insert on invoice_items for each row execute function forbid_item_saldo_awal();

-- Tampilkan penanda saldo awal di view saldo faktur (kolom baru di paling akhir)
create or replace view v_invoice_balance with (security_invoker = true) as
select i.id as invoice_id, i.nomor, i.customer_id, i.sales_user_id, i.tgl, i.jatuh_tempo, i.total, i.status,
  coalesce(a.dibayar, 0)::bigint as dibayar, coalesce(r.kredit, 0)::bigint as kredit_retur,
  (i.total - coalesce(a.dibayar, 0) - coalesce(r.kredit, 0))::bigint as sisa,
  (today_local() - i.jatuh_tempo) as hari_terlambat,
  i.site_id,
  i.saldo_awal
from invoices i
left join lateral (select sum(pa.jumlah) dibayar from payment_allocations pa join payments p on p.id = pa.payment_id where pa.invoice_id = i.id and p.status = 'aktif') a on true
left join lateral (select sum(sr.total) kredit from sales_returns sr where sr.invoice_id = i.id and sr.status = 'aktif') r on true
where i.status in ('terbit','lunas');

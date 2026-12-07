-- 0006: view, konteks pengingat, RLS, hak akses

create function has_role(variadic p user_role[]) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth_role() = any(p), false)
$$;

-- ===== View (security_invoker: mengikuti RLS pemanggil) =====
create view v_stock_balance with (security_invoker = true) as
with cfg as (select ambang_umur_kuning_hari k, ambang_umur_merah_hari r from settings limit 1),
agg as (
  select m.batch_id, m.location_id, sum(m.qty_dasar)::bigint saldo_dasar, sum(m.berat_gram)::bigint saldo_berat_gram
  from stock_movements m group by m.batch_id, m.location_id having sum(m.qty_dasar) <> 0 or sum(m.berat_gram) <> 0)
select a.batch_id, b.product_id, p.sku, p.nama as produk, p.tracking, b.nomor_batch, b.tgl_kedaluwarsa,
  a.location_id, l.kode as lokasi, l.tipe as lokasi_tipe, b.status as batch_status,
  a.saldo_dasar, a.saldo_berat_gram,
  (b.tgl_kedaluwarsa - today_local()) as sisa_hari,
  case when b.tgl_kedaluwarsa < today_local() then 'kedaluwarsa'
       when (b.tgl_kedaluwarsa - today_local()) <= cfg.r then 'merah'
       when (b.tgl_kedaluwarsa - today_local()) <= cfg.k then 'kuning' else 'aman' end as level_umur,
  (b.status = 'aktif' and l.tipe = 'normal' and b.tgl_kedaluwarsa >= today_local()) as dapat_dijual
from agg a join batches b on b.id = a.batch_id join products p on p.id = b.product_id join locations l on l.id = a.location_id cross join cfg;

create view v_stock_product with (security_invoker = true) as
select p.id as product_id, p.sku, p.nama as produk, p.tracking, p.min_stock, p.aktif,
  coalesce(sum(v.saldo_dasar), 0)::bigint as saldo_dasar,
  coalesce(sum(v.saldo_berat_gram), 0)::bigint as saldo_berat_gram,
  coalesce(sum(v.saldo_dasar) filter (where v.dapat_dijual), 0)::bigint as saldo_dapat_dijual,
  coalesce(sum(v.saldo_berat_gram) filter (where v.dapat_dijual), 0)::bigint as berat_dapat_dijual_gram,
  count(distinct v.batch_id) filter (where v.level_umur = 'kuning') as batch_kuning,
  count(distinct v.batch_id) filter (where v.level_umur in ('merah','kedaluwarsa')) as batch_merah,
  (p.min_stock > 0 and coalesce(sum(v.saldo_dasar) filter (where v.dapat_dijual), 0) < p.min_stock) as di_bawah_minimum
from products p left join v_stock_balance v on v.product_id = p.id group by p.id;

create view v_expiring_batches with (security_invoker = true) as
select * from v_stock_balance where level_umur in ('kuning','merah','kedaluwarsa') and saldo_dasar > 0;

create view v_invoice_balance with (security_invoker = true) as
select i.id as invoice_id, i.nomor, i.customer_id, i.sales_user_id, i.tgl, i.jatuh_tempo, i.total, i.status,
  coalesce(a.dibayar, 0)::bigint as dibayar, coalesce(r.kredit, 0)::bigint as kredit_retur,
  (i.total - coalesce(a.dibayar, 0) - coalesce(r.kredit, 0))::bigint as sisa,
  (today_local() - i.jatuh_tempo) as hari_terlambat
from invoices i
left join lateral (select sum(pa.jumlah) dibayar from payment_allocations pa join payments p on p.id = pa.payment_id where pa.invoice_id = i.id and p.status = 'aktif') a on true
left join lateral (select sum(sr.total) kredit from sales_returns sr where sr.invoice_id = i.id and sr.status = 'aktif') r on true
where i.status in ('terbit','lunas');

-- Aging berdasarkan hari lewat jatuh tempo: <0 belum jatuh tempo, 0-7, 8-14, 15-30, >30
create view v_receivable_aging with (security_invoker = true) as
select b.customer_id, c.nama as pelanggan,
  coalesce(sum(b.sisa) filter (where b.hari_terlambat < 0), 0)::bigint as belum_jatuh_tempo,
  coalesce(sum(b.sisa) filter (where b.hari_terlambat between 0 and 7), 0)::bigint as hari_0_7,
  coalesce(sum(b.sisa) filter (where b.hari_terlambat between 8 and 14), 0)::bigint as hari_8_14,
  coalesce(sum(b.sisa) filter (where b.hari_terlambat between 15 and 30), 0)::bigint as hari_15_30,
  coalesce(sum(b.sisa) filter (where b.hari_terlambat > 30), 0)::bigint as hari_di_atas_30,
  sum(b.sisa)::bigint as total_sisa, count(*) as jumlah_faktur, max(b.hari_terlambat) as terlambat_maks
from v_invoice_balance b join customers c on c.id = b.customer_id where b.sisa > 0 group by b.customer_id, c.nama;

create view v_customer_credit with (security_invoker = true) as
select p.customer_id, (sum(p.jumlah - coalesce(a.x, 0)))::bigint as saldo_lebih_bayar
from payments p left join lateral (select sum(jumlah) x from payment_allocations where payment_id = p.id) a on true
where p.status = 'aktif' group by p.customer_id;

-- ===== View berbiaya: hanya owner, admin, keuangan (dijaga di dalam view) =====
create view v_sales_profit as
select 'jual'::text as jenis, i.tgl, i.id as invoice_id, i.customer_id, ii.product_id, ii.jumlah as omzet,
  coalesce(lc.hpp_total, 0)::bigint as hpp, (ii.jumlah - coalesce(lc.hpp_total, 0))::bigint as laba
from invoice_items ii join invoices i on i.id = ii.invoice_id and i.status in ('terbit','lunas')
left join line_costs lc on lc.ref_type = 'invoice_item' and lc.ref_id = ii.id
where auth_role() in ('owner','admin','keuangan')
union all
select 'retur', r.tgl, r.invoice_id, r.customer_id, ii.product_id, -ri.nilai, -coalesce(lc.hpp_total, 0)::bigint,
  -(ri.nilai - coalesce(lc.hpp_total, 0))::bigint
from sales_return_items ri join sales_returns r on r.id = ri.return_id and r.status = 'aktif'
join invoice_items ii on ii.id = ri.invoice_item_id
left join line_costs lc on lc.ref_type = 'return_item' and lc.ref_id = ri.id
where auth_role() in ('owner','admin','keuangan');

create view v_stock_losses as
select (m.created_at at time zone (select timezone from settings limit 1))::date as tgl, m.batch_id, b.product_id, m.jenis, m.catatan,
  (-1 * case when p.tracking = 'catch_weight' then (m.berat_gram::bigint * coalesce(bc.hpp_per_unit, 0) + (case when m.berat_gram >= 0 then 500 else -500 end)) / 1000
             else m.qty_dasar::bigint * coalesce(bc.hpp_per_unit, 0) end)::bigint as nilai_rugi
from stock_movements m join batches b on b.id = m.batch_id join products p on p.id = b.product_id left join batch_costs bc on bc.batch_id = b.id
where auth_role() in ('owner','admin','keuangan')
  and (m.jenis = 'buang' or (m.jenis = 'penyesuaian' and (m.qty_dasar < 0 or (m.qty_dasar = 0 and m.berat_gram < 0))));

create view v_supplier_payables as
select g.id as receipt_id, g.nomor, g.supplier_id, g.tgl, lc.hpp_total as total_tagihan
from goods_receipts g join line_costs lc on lc.ref_type = 'receipt' and lc.ref_id = g.id
where g.status = 'terkonfirmasi' and auth_role() in ('owner','admin','keuangan');

-- ===== Konteks pengingat pembayaran =====
create function build_reminder_context(p_customer uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c customers; s settings; v_fak jsonb; v_total bigint; v_last timestamptz;
begin
  perform require_role('owner','admin','keuangan');
  select * into c from customers where id = p_customer;
  if not found then raise exception 'Pelanggan tidak ditemukan'; end if;
  select * into s from settings limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('invoice_id', b.invoice_id, 'nomor', b.nomor, 'tgl', b.tgl, 'jatuh_tempo', b.jatuh_tempo,
      'total', b.total, 'sudah_dibayar', b.total - b.sisa, 'sisa', b.sisa, 'hari_terlambat', b.hari_terlambat) order by b.jatuh_tempo, b.nomor), '[]'::jsonb),
    coalesce(sum(b.sisa), 0)
    into v_fak, v_total
  from (select i.id as invoice_id, i.nomor, i.tgl, i.jatuh_tempo, i.total, i.status, bi.sisa, bi.hari_terlambat
        from v_invoice_balance_internal bi join invoices i on i.id = bi.invoice_id
        where bi.customer_id = p_customer and bi.sisa > 0 and i.status = 'terbit') b;
  select max(dikonfirmasi_terkirim_at) into v_last from payment_reminders where customer_id = p_customer;
  return jsonb_build_object(
    'pelanggan', jsonb_build_object('id', c.id, 'nama', c.nama, 'wa_nomor', c.wa_nomor, 'boleh_diingatkan', c.boleh_diingatkan),
    'usaha', jsonb_build_object('nama_usaha', s.nama_usaha, 'info_pembayaran', s.info_pembayaran),
    'faktur', v_fak, 'total_sisa', v_total, 'terakhir_diingatkan', v_last);
end $$;

-- ===== RLS =====
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

do $$
declare
  rows jsonb := '[
   ["categories","ALL","owner,admin"],["products","ALL","owner,admin"],["product_uoms","ALL","owner,admin"],
   ["warehouses","ALL","owner,admin"],["locations","ALL","owner,admin"],["price_lists","ALL","owner,admin"],["price_list_items","ALL","owner,admin"],
   ["suppliers","owner,admin,keuangan,gudang","owner,admin"],
   ["product_costs","owner,admin,keuangan",null],["batch_costs","owner,admin,keuangan",null],["line_costs","owner,admin,keuangan",null],
   ["purchase_orders","owner,admin,keuangan,gudang","owner,admin"],["purchase_order_items","owner,admin,keuangan,gudang","owner,admin"],
   ["goods_receipts","owner,admin,keuangan,gudang","owner,admin,gudang"],["goods_receipt_items","owner,admin,keuangan,gudang","owner,admin,gudang"],
   ["batches","ALL",null],["batch_cartons","ALL",null],["stock_movements","ALL",null],
   ["picks","owner,admin,keuangan,gudang",null],["delivery_notes","owner,admin,keuangan,gudang",null],
   ["sales_returns","owner,admin,keuangan,gudang",null],["sales_return_items","owner,admin,keuangan,gudang",null],
   ["expense_categories","owner,admin,keuangan","owner,keuangan"],["expenses","owner,admin,keuangan","owner,keuangan"],
   ["settings","ALL","owner"],["profiles","ALL","owner"],["message_templates","owner,admin,keuangan","owner"],
   ["audit_log","owner",null]
  ]';
  e jsonb; sel text;
begin
  for e in select * from jsonb_array_elements(rows) loop
    sel := case when e->>1 = 'ALL' then 'owner,admin,keuangan,gudang,sales' else e->>1 end;
    execute format('create policy %I on %I for select to authenticated using (has_role(variadic %L::user_role[]))', (e->>0)||'_sel', e->>0, '{'||sel||'}');
    if e->>2 is not null then
      execute format('create policy %I on %I for all to authenticated using (has_role(variadic %L::user_role[])) with check (has_role(variadic %L::user_role[]))',
        (e->>0)||'_mod', e->>0, '{'||(e->>2)||'}', '{'||(e->>2)||'}');
    end if;
  end loop;
end $$;

-- Pelanggan dan turunannya: sales hanya melihat miliknya
create policy customers_sel on customers for select to authenticated
  using (has_role('owner','admin','keuangan','gudang') or (has_role('sales') and sales_user_id = auth.uid()));
create policy customers_mod on customers for all to authenticated using (has_role('owner','admin')) with check (has_role('owner','admin'));

create policy customer_prices_sel on customer_prices for select to authenticated
  using (has_role('owner','admin','keuangan') or (has_role('sales') and exists (select 1 from customers c where c.id = customer_id)));
create policy customer_prices_mod on customer_prices for all to authenticated using (has_role('owner','admin')) with check (has_role('owner','admin'));

create policy sales_orders_sel on sales_orders for select to authenticated
  using (has_role('owner','admin','keuangan','gudang') or (has_role('sales') and sales_user_id = auth.uid()));
create policy sales_orders_mod on sales_orders for all to authenticated using (has_role('owner','admin')) with check (has_role('owner','admin'));
create policy sales_orders_sales_ins on sales_orders for insert to authenticated
  with check (has_role('sales') and sales_user_id = auth.uid() and status = 'draft' and exists (select 1 from customers c where c.id = customer_id));
create policy sales_orders_sales_upd on sales_orders for update to authenticated
  using (has_role('sales') and sales_user_id = auth.uid() and status = 'draft')
  with check (has_role('sales') and sales_user_id = auth.uid() and status = 'draft' and exists (select 1 from customers c where c.id = customer_id));

create policy sales_order_items_sel on sales_order_items for select to authenticated
  using (has_role('owner','admin','keuangan','gudang') or exists (select 1 from sales_orders o where o.id = order_id));
create policy sales_order_items_mod on sales_order_items for all to authenticated using (has_role('owner','admin')) with check (has_role('owner','admin'));
create policy sales_order_items_sales on sales_order_items for all to authenticated
  using (has_role('sales') and exists (select 1 from sales_orders o where o.id = order_id and o.sales_user_id = auth.uid() and o.status = 'draft'))
  with check (has_role('sales') and exists (select 1 from sales_orders o where o.id = order_id and o.sales_user_id = auth.uid() and o.status = 'draft'));

create policy invoices_sel on invoices for select to authenticated
  using (has_role('owner','admin','keuangan') or (has_role('sales') and sales_user_id = auth.uid()));
create policy invoice_items_sel on invoice_items for select to authenticated
  using (has_role('owner','admin','keuangan') or (has_role('sales') and exists (select 1 from invoices i where i.id = invoice_id)));
create policy payments_sel on payments for select to authenticated
  using (has_role('owner','admin','keuangan') or (has_role('sales') and exists (select 1 from customers c where c.id = customer_id)));
create policy payment_allocations_sel on payment_allocations for select to authenticated
  using (has_role('owner','admin','keuangan') or (has_role('sales') and exists (select 1 from invoices i where i.id = invoice_id)));
create policy payment_reminders_sel on payment_reminders for select to authenticated
  using (has_role('owner','admin','keuangan') or (has_role('sales') and exists (select 1 from customers c where c.id = customer_id)));
create policy payment_reminders_ins on payment_reminders for insert to authenticated
  with check (has_role('owner','admin','keuangan') and user_id = auth.uid());
-- document_sequences: RLS aktif tanpa kebijakan = tertutup untuk pengguna

-- ===== Hak akses tabel dan fungsi =====
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

grant select on all tables in schema public to authenticated;
revoke select on v_invoice_balance_internal, document_sequences from authenticated;
grant insert, update, delete on categories, products, product_uoms, suppliers, customers, customer_prices, price_lists, price_list_items,
  warehouses, locations, purchase_orders, purchase_order_items, goods_receipts, goods_receipt_items, sales_orders, sales_order_items,
  expense_categories, expenses, settings, profiles, message_templates to authenticated;
grant insert on payment_reminders to authenticated;

grant execute on function auth_role(), has_role(user_role[]), today_local(), pack_factor(uuid), line_total(pricing_unit_t,bigint,bigint,integer,bigint),
  resolve_price(uuid,uuid), invoice_sisa(uuid),
  confirm_goods_receipt(uuid), place_purchase_order(uuid), set_cost(text,uuid,bigint,bigint), submit_sales_order(uuid), approve_sales_order(uuid),
  suggest_fefo_picks(uuid), confirm_picks(uuid,jsonb), issue_invoice(uuid), allocate_payment(uuid,jsonb),
  record_payment(uuid,date,payment_method,bigint,jsonb,text), create_sales_return(uuid,return_reason,jsonb,text), cancel_document(text,uuid,text),
  adjust_stock(uuid,uuid,movement_type,integer,uuid[],text), move_stock(uuid,uuid,uuid,integer,uuid[],text), build_reminder_context(uuid),
  expire_batches() to authenticated;

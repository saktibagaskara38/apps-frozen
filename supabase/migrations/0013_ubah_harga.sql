-- 0013: harga jual bisa diubah per transaksi, dengan alasan dan jejak
-- Harga standar (khusus pelanggan atau daftar harga) dicatat pada tiap baris order oleh database. Bila harga jual berbeda
-- dari standar, alasan wajib. Diskon yang melebihi batas pada order sales membuat order menunggu persetujuan.
-- Perubahan tercatat di audit_log lewat trigger standar tabel.

alter table settings add column batas_diskon_persen integer not null default 5 check (batas_diskon_persen between 0 and 100);
alter table sales_order_items add column harga_standar bigint, add column alasan_harga text;

create function price_override_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare v_cust uuid;
begin
  select customer_id into v_cust from sales_orders where id = new.order_id;
  if tg_op = 'INSERT' or new.product_id is distinct from old.product_id then
    new.harga_standar := resolve_price(v_cust, new.product_id); -- selalu dari database, bukan kiriman klien
  else
    new.harga_standar := old.harga_standar;
  end if;
  new.alasan_harga := nullif(btrim(coalesce(new.alasan_harga, '')), '');
  if new.harga_standar is not null and new.harga_satuan = new.harga_standar then
    new.alasan_harga := null; -- tidak ada perubahan harga
  elsif new.alasan_harga is null or char_length(new.alasan_harga) < 3 then
    raise exception 'Harga berbeda dari harga standar. Alasan perubahan harga wajib diisi (minimal 3 karakter)';
  end if;
  return new;
end $$;
create trigger soi_price before insert or update of harga_satuan, alasan_harga, product_id on sales_order_items for each row execute function price_override_guard();

-- Baris order lama (jika ada) dianggap sesuai standar saat itu
update sales_order_items set harga_standar = harga_satuan where harga_standar is null;

-- submit_sales_order: sama seperti 0005, ditambah pemeriksaan diskon di atas batas untuk sales
create or replace function submit_sales_order(p_order uuid) returns order_status language plpgsql security definer set search_path = public as $$
declare o sales_orders; c customers; s settings; v_total bigint; v_piutang bigint; v_late integer; v_alasan text; v_disc record;
begin
  perform require_role('owner','admin','sales');
  select * into o from sales_orders where id = p_order for update;
  if not found then raise exception 'Order tidak ditemukan'; end if;
  if auth_role() = 'sales' and o.sales_user_id is distinct from auth.uid() then raise exception 'Order ini bukan milik Anda' using errcode = '42501'; end if;
  if o.status <> 'draft' then raise exception 'Order sudah dikirim'; end if;
  if not exists (select 1 from sales_order_items where order_id = p_order) then raise exception 'Order belum punya barang'; end if;
  select * into c from customers where id = o.customer_id;
  select * into s from settings limit 1;
  select coalesce(sum(case when i.pricing_unit = 'kg' then (coalesce(i.estimasi_berat_gram, 0)::bigint * i.harga_satuan + 500) / 1000
        else line_total(i.pricing_unit, i.qty_dasar, 0, pack_factor(i.product_id), i.harga_satuan) end), 0) into v_total
    from sales_order_items i where i.order_id = p_order;
  select piutang, terlambat_maks into v_piutang, v_late from customer_exposure(o.customer_id);
  if c.limit_kredit > 0 and v_piutang + v_total > c.limit_kredit then v_alasan := format('Piutang %s + order %s melewati limit %s', v_piutang, v_total, c.limit_kredit); end if;
  if v_late > s.ambang_tunggakan_hari then v_alasan := concat_ws('; ', v_alasan, format('Ada faktur terlambat %s hari (batas %s)', v_late, s.ambang_tunggakan_hari)); end if;
  -- Harga jual di bawah harga standar melebihi batas diskon: perlu persetujuan, kecuali pembuatnya owner/admin
  if auth_role() = 'sales' then
    select count(*) as n, max(((i.harga_standar - i.harga_satuan) * 100.0) / nullif(i.harga_standar, 0)) as maks into v_disc
      from sales_order_items i
     where i.order_id = p_order and i.harga_standar > 0 and i.harga_satuan < i.harga_standar
       and ((i.harga_standar - i.harga_satuan) * 100.0) / i.harga_standar > s.batas_diskon_persen;
    if v_disc.n > 0 then
      v_alasan := concat_ws('; ', v_alasan, format('%s barang dijual di bawah harga standar lebih dari %s%% (terbesar %s%%)', v_disc.n, s.batas_diskon_persen, round(v_disc.maks, 1))); end if;
  end if;
  update sales_orders set nomor = coalesce(nomor, next_document_number('order')),
    status = case when v_alasan is null then 'disetujui'::order_status else 'menunggu_persetujuan' end,
    flag_kredit = v_alasan is not null, alasan_flag = v_alasan,
    disetujui_oleh = case when v_alasan is null then auth.uid() end, disetujui_at = case when v_alasan is null then now() end
  where id = p_order returning status into o.status;
  return o.status;
end $$;

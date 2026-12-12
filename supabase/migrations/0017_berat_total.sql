-- 0015: penerimaan dengan berat total
-- Karton berat variabel boleh diterima dengan berat total saja; aplikasi membagi rata ke tiap karton. Ditandai agar
-- jelas bahwa berat per karton adalah rata-rata, bukan hasil timbang satuan.
alter table goods_receipt_items add column berat_rata boolean not null default false;
alter table batches add column berat_rata boolean not null default false;

create function mark_batch_berat_rata() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.receipt_item_id is not null and exists (select 1 from goods_receipt_items where id = new.receipt_item_id and berat_rata) then
    new.berat_rata := true;
    new.catatan_terima := concat_ws('; ', new.catatan_terima, 'Berat karton rata-rata dari berat total, bukan timbang satuan');
  end if;
  return new;
end $$;
create trigger batches_berat_rata before insert on batches for each row execute function mark_batch_berat_rata();

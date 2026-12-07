-- Data awal struktural (bukan data bisnis nyata). Aman dijalankan ulang.
insert into settings (singleton) values (true) on conflict (singleton) do nothing;

insert into categories (nama) values ('Nugget'),('Sosis'),('Bakso'),('Ayam'),('Daging Sapi'),('Seafood'),('Dimsum'),('Kentang dan Sayur Beku'),('Lain-lain')
on conflict (nama) do nothing;

insert into expense_categories (nama) values ('Listrik freezer'),('BBM'),('Gaji'),('Sewa'),('Perawatan'),('Lain-lain')
on conflict (nama) do nothing;

insert into price_lists (nama) values ('Eceran'),('Agen'),('Grosir') on conflict (nama) do nothing;

insert into warehouses (nama)
select 'Gudang Utama' where not exists (select 1 from warehouses);
insert into locations (warehouse_id, kode, nama, tipe)
select w.id, v.kode, v.nama, v.tipe::location_type from warehouses w
cross join (values ('FRZ-A','Freezer A','normal'),('FRZ-B','Freezer B','normal'),('KARANTINA','Area karantina','karantina')) v(kode,nama,tipe)
where w.nama = 'Gudang Utama' on conflict (warehouse_id, kode) do nothing;

insert into message_templates (kode, nama, isi, urutan) values
('jatuh_tempo','Pengingat jatuh tempo',
 'Halo {nama_pelanggan}, kami dari {nama_usaha} mengingatkan bahwa faktur {nomor_faktur} tanggal {tgl_faktur} sebesar {total} akan jatuh tempo pada {jatuh_tempo}. {info_pembayaran} Mohon konfirmasi jika sudah dibayar. Terima kasih.', 1),
('lewat_jatuh_tempo','Lewat jatuh tempo',
 'Halo {nama_pelanggan}, faktur {nomor_faktur} dari {nama_usaha} sudah lewat jatuh tempo {hari_terlambat} hari (jatuh tempo {jatuh_tempo}) dengan sisa tagihan {sisa}. {info_pembayaran} Mohon konfirmasi kapan pembayaran dapat dilakukan. Terima kasih.', 2),
('terlambat_lama','Terlambat lama',
 E'Halo {nama_pelanggan}, berikut tagihan yang masih terbuka di {nama_usaha}:\n{daftar_faktur}\nTotal sisa {total_sisa}. {info_pembayaran} Mohon kepastian tanggal pembayarannya. Terima kasih.', 3),
('kurang_bayar','Kurang bayar',
 'Halo {nama_pelanggan}, terima kasih atas pembayaran Anda ke {nama_usaha}. Untuk faktur {nomor_faktur} (total {total}), pembayaran yang kami terima {sudah_dibayar}, sehingga masih tersisa {sisa}. {info_pembayaran} Mohon konfirmasi jika sudah dibayar. Terima kasih.', 4)
on conflict (kode) do nothing;

"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanPelanggan } from "./aksi";

export type PelangganAwal = {
  id?: string; nama: string; tipe: string; price_list_id: string | null; sales_user_id: string | null; limit_kredit: number; tempo_hari: number;
  alamat: string | null; telp: string | null; wa_nomor: string | null; boleh_diingatkan: boolean; aktif: boolean;
};
const KOSONG: PelangganAwal = { nama: "", tipe: "toko", price_list_id: null, sales_user_id: null, limit_kredit: 0, tempo_hari: 0, alamat: null, telp: null, wa_nomor: null, boleh_diingatkan: true, aktif: true };
const TIPE = ["reseller", "agen", "restoran", "kafe", "toko", "katering", "lainnya"];

export function FormPelanggan({ awal = KOSONG, daftarHarga, sales, bolehUbah }: {
  awal?: PelangganAwal; daftarHarga: Array<{ id: string; nama: string }>; sales: Array<{ user_id: string; nama: string }>; bolehUbah: boolean;
}) {
  const [s, aksi] = useActionState<Status, FormData>(simpanPelanggan, {});
  const e = s.errors ?? {};
  return (
    <form action={aksi} noValidate className="space-y-4">
      {awal.id && <input type="hidden" name="id" value={awal.id} />}
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <fieldset disabled={!bolehUbah} className="space-y-4">
        <Kartu className="p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputTeks id="nama" name="nama" label="Nama pelanggan" defaultValue={awal.nama} error={e.nama} />
            <Isian id="tipe" label="Tipe" error={e.tipe}>
              {(a) => (
                <select {...a} name="tipe" defaultValue={awal.tipe} className={`${kelasIsian} capitalize`}>
                  {TIPE.map((t) => <option key={t} value={t}>{t[0]!.toUpperCase() + t.slice(1)}</option>)}
                </select>
              )}
            </Isian>
            <Isian id="price_list_id" label="Daftar harga" error={e.price_list_id}>
              {(a) => (
                <select {...a} name="price_list_id" defaultValue={awal.price_list_id ?? ""} className={kelasIsian}>
                  <option value="">Belum ditetapkan</option>
                  {daftarHarga.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
                </select>
              )}
            </Isian>
            <Isian id="sales_user_id" label="Sales penanggung jawab" error={e.sales_user_id}>
              {(a) => (
                <select {...a} name="sales_user_id" defaultValue={awal.sales_user_id ?? ""} className={kelasIsian}>
                  <option value="">Tanpa sales</option>
                  {sales.map((u) => <option key={u.user_id} value={u.user_id}>{u.nama}</option>)}
                </select>
              )}
            </Isian>
            <InputTeks id="limit_kredit" name="limit_kredit" type="number" inputMode="numeric" label="Limit kredit (Rp)" defaultValue={awal.limit_kredit} error={e.limit_kredit} hint="0 berarti tanpa kredit." />
            <InputTeks id="tempo_hari" name="tempo_hari" type="number" inputMode="numeric" label="Tempo (hari)" defaultValue={awal.tempo_hari} error={e.tempo_hari} />
            <InputTeks id="telp" name="telp" type="tel" label="Telepon" defaultValue={awal.telp ?? ""} error={e.telp} />
            <InputTeks id="wa_nomor" name="wa_nomor" type="tel" label="Nomor WhatsApp" defaultValue={awal.wa_nomor ?? ""} error={e.wa_nomor} hint="Contoh 081234567890; disimpan sebagai 6281234567890." />
            <div className="sm:col-span-2"><InputTeks id="alamat" name="alamat" label="Alamat" defaultValue={awal.alamat ?? ""} error={e.alamat} /></div>
          </div>
          <div className="mt-4 space-y-1">
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="boleh_diingatkan" defaultChecked={awal.boleh_diingatkan} className="size-5" /><span className="text-sm font-medium">Boleh dikirimi pengingat pembayaran lewat WhatsApp</span></label>
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="aktif" defaultChecked={awal.aktif} className="size-5" /><span className="text-sm font-medium">Pelanggan aktif</span></label>
          </div>
        </Kartu>
        {bolehUbah && <Tombol type="submit" menyimpan>Simpan pelanggan</Tombol>}
      </fieldset>
    </form>
  );
}

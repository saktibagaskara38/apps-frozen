"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanProduk } from "./aksi";

export type ProdukAwal = {
  id?: string; sku: string; nama: string; category_id: string | null; tracking: "fixed" | "catch_weight";
  pricing_unit: "pack" | "karton" | "kg"; isi_per_karton: number | null; shelf_life_days: number | null; min_stock: number;
  izin_edar_bpom: string | null; halal_no: string | null; stok_awal_selesai: boolean; aktif: boolean; brand_ids: string[];
};

const KOSONG: ProdukAwal = { sku: "", nama: "", category_id: null, tracking: "fixed", pricing_unit: "pack", isi_per_karton: null, shelf_life_days: null, min_stock: 0, izin_edar_bpom: null, halal_no: null, stok_awal_selesai: false, aktif: true, brand_ids: [] };

export function FormProduk({ awal = KOSONG, kategori, merek, bolehUbah }: { awal?: ProdukAwal; kategori: Array<{ id: string; nama: string }>; merek: Array<{ id: string; nama: string }>; bolehUbah: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanProduk, {});
  const [tracking, setTracking] = useState(awal.tracking);
  const [satuan, setSatuan] = useState(awal.pricing_unit);
  const [pilihMerek, setPilihMerek] = useState<string[]>(awal.brand_ids);
  const ubahMerek = (id: string, on: boolean) => setPilihMerek((a) => (on ? [...a, id] : a.filter((x) => x !== id)));
  const e = s.errors ?? {};
  const opsiSatuan = tracking === "catch_weight" ? ["kg", "karton"] : ["pack", "karton"];
  const satuanSah = opsiSatuan.includes(satuan) ? satuan : opsiSatuan[0]!;
  return (
    <form action={aksi} noValidate className="space-y-4">
      {awal.id && <input type="hidden" name="id" value={awal.id} />}
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <fieldset disabled={!bolehUbah} className="space-y-4">
        <Kartu className="p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputTeks id="sku" name="sku" label="SKU" defaultValue={awal.sku} error={e.sku} autoCapitalize="characters" />
            <InputTeks id="nama" name="nama" label="Nama produk" defaultValue={awal.nama} error={e.nama} />
            <Isian id="category_id" label="Kategori" error={e.category_id}>
              {(a) => (
                <select {...a} name="category_id" defaultValue={awal.category_id ?? ""} className={kelasIsian}>
                  <option value="">Tanpa kategori</option>
                  {kategori.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
              )}
            </Isian>
            <fieldset className="space-y-2 sm:col-span-2" aria-describedby="hint-merek" aria-invalid={e.brand_id ? true : undefined}>
              <legend className="text-sm font-medium">Merek <span className="text-crit" aria-hidden>*</span></legend>
              {merek.length === 0 ? (
                <p className="text-sm text-muted">Belum ada merek aktif. <Link href="/produk/merek" className="font-medium text-accent underline underline-offset-2">Tambah merek dulu</Link>.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {merek.map((m) => (
                    <label key={m.id} className="flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm">
                      <input type="checkbox" name="brand_id" value={m.id} checked={pilihMerek.includes(m.id)} onChange={(ev) => ubahMerek(m.id, ev.target.checked)} className="size-5" />
                      {m.nama}
                    </label>
                  ))}
                </div>
              )}
              <p id="hint-merek" className="text-xs text-muted">Wajib pilih minimal satu; satu produk boleh punya beberapa merek.</p>
              {e.brand_id && <p role="alert" className="text-sm text-crit">{e.brand_id}</p>}
            </fieldset>
            <Isian id="tracking" label="Jenis pelacakan" hint="Berat variabel: tiap karton ditimbang saat terima dan saat kirim." error={e.tracking}>
              {(a) => (
                <select {...a} name="tracking" value={tracking} onChange={(ev) => setTracking(ev.target.value as ProdukAwal["tracking"])} className={kelasIsian}>
                  <option value="fixed">Berat tetap (per pack)</option>
                  <option value="catch_weight">Berat variabel (per karton)</option>
                </select>
              )}
            </Isian>
            <Isian id="pricing_unit" label="Satuan harga" error={e.pricing_unit}>
              {(a) => (
                <select {...a} name="pricing_unit" value={satuanSah} onChange={(ev) => setSatuan(ev.target.value as ProdukAwal["pricing_unit"])} className={kelasIsian}>
                  {opsiSatuan.map((o) => <option key={o} value={o}>{o === "pack" ? "Per pack" : o === "kg" ? "Per kg" : "Per karton"}</option>)}
                </select>
              )}
            </Isian>
            {tracking === "fixed" && (
              <InputTeks id="isi_per_karton" name="isi_per_karton" type="number" inputMode="numeric" label="Isi per karton (pack)"
                defaultValue={awal.isi_per_karton ?? ""} error={e.isi_per_karton} hint="Wajib bila dihargai per karton." />
            )}
            <InputTeks id="shelf_life_days" name="shelf_life_days" type="number" inputMode="numeric" label="Umur simpan (hari)" defaultValue={awal.shelf_life_days ?? ""} error={e.shelf_life_days} />
            <InputTeks id="min_stock" name="min_stock" type="number" inputMode="numeric" label="Stok minimum" defaultValue={awal.min_stock} error={e.min_stock}
              hint={tracking === "catch_weight" ? "Dalam karton." : "Dalam pack."} />
            <InputTeks id="izin_edar_bpom" name="izin_edar_bpom" label="Izin edar BPOM" defaultValue={awal.izin_edar_bpom ?? ""} error={e.izin_edar_bpom} />
            <InputTeks id="halal_no" name="halal_no" label="Nomor halal" defaultValue={awal.halal_no ?? ""} error={e.halal_no} />
          </div>
          <label className="mt-4 flex min-h-11 items-center gap-3">
            <input type="checkbox" name="aktif" defaultChecked={awal.aktif} className="size-5" />
            <span className="text-sm font-medium">Produk aktif</span>
          </label>
          <label className="mt-2 flex min-h-11 items-center gap-3">
            <input type="checkbox" name="stok_awal_selesai" defaultChecked={awal.stok_awal_selesai} className="size-5" />
            <span className="text-sm font-medium">Stok produk ini sudah tercatat lengkap</span>
          </label>
          <p className="text-xs text-muted">Bila dicentang, pilihan &quot;stok belum tercatat&quot; tidak muncul lagi saat picking produk ini. Centang setelah stok awalnya selesai dihitung.</p>
          <p className="mt-2 text-xs text-muted">Produk yang pernah bertransaksi tidak dihapus; nonaktifkan agar tidak muncul di transaksi baru.</p>
        </Kartu>
        {bolehUbah && <Tombol type="submit" menyimpan>Simpan produk</Tombol>}
      </fieldset>
    </form>
  );
}

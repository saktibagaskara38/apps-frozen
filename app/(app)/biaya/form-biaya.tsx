"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { PilihBerkas } from "@/components/ui/berkas";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { batalkanBiaya, catatBiaya, tambahKategoriBiaya } from "./aksi";

export function FormBiaya({ kategori, hariIni }: { kategori: Array<{ id: string; nama: string }>; hariIni: string }) {
  const [s, aksi] = useActionState<Status, FormData>(catatBiaya, {});
  const e = s.errors ?? {};
  return (
    <Kartu className="p-4">
      <form action={aksi} noValidate className="space-y-3" key={s.ok ? "ok" : "form"}>
        <h2 className="text-lg font-semibold">Catat biaya</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Isian id="kat" label="Kategori" error={e.category_id}>{(a) => (
            <select {...a} name="category_id" defaultValue="" className={kelasIsian}><option value="">Pilih kategori</option>{kategori.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>)}</Isian>
          <InputTeks id="tgl" name="tgl" type="date" label="Tanggal" defaultValue={hariIni} error={e.tgl} />
          <InputTeks id="jumlah" name="jumlah" type="number" inputMode="numeric" label="Jumlah (Rp)" error={e.jumlah} />
          <InputTeks id="catatan" name="catatan" label="Catatan" error={e.catatan} />
        </div>
        <Isian id="bukti" label="Foto atau PDF bukti (opsional, maks 5 MB)" error={e.bukti}>{(a) => <PilihBerkas {...a} name="bukti" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" />}</Isian>
        {s.error && <Pesan nada="crit">{s.error}</Pesan>}
        {s.ok && <Pesan nada="ok">Biaya tersimpan.</Pesan>}
        <Tombol type="submit" menyimpan>Simpan biaya</Tombol>
      </form>
    </Kartu>
  );
}

export function FormBatalBiaya({ id }: { id: string }) {
  const [s, aksi] = useActionState<Status, FormData>(batalkanBiaya, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-2">
        <InputTeks id={`alasan-${id}`} name="alasan" label="Alasan membatalkan" error={s.errors?.alasan} className="min-w-0 flex-1 basis-48" />
        <Tombol type="submit" varian="bahaya" menyimpan>Batalkan</Tombol>
      </div>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
    </form>
  );
}

export function FormKategori() {
  const [s, aksi] = useActionState<Status, FormData>(tambahKategoriBiaya, {});
  return (
    <form action={aksi} className="flex flex-wrap items-end gap-2" key={s.ok ? "ok" : "form"}>
      <InputTeks id="nama-kat" name="nama" label="Kategori baru" error={s.errors?.nama} className="w-56" />
      <Tombol type="submit" varian="sekunder" menyimpan>Tambah</Tombol>
      {s.error && <span role="alert" className="pb-3 text-sm text-crit">{s.error}</span>}
    </form>
  );
}

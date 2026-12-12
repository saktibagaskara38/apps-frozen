"use client";

import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { PilihBerkas } from "@/components/ui/berkas";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { batalkanBiaya, catatBiaya, tambahKategoriBiaya, tambahKendaraan, ubahAktifKendaraan } from "./aksi";

export function FormBiaya({ kategori, kendaraan, hariIni }: { kategori: Array<{ id: string; nama: string; jenis: string }>; kendaraan: Array<{ id: string; nama: string; plat: string | null }>; hariIni: string }) {
  const [s, aksi] = useActionState<Status, FormData>(catatBiaya, {});
  const [kat, setKat] = useState("");
  const prive = kategori.find((k) => k.id === kat)?.jenis === "prive";
  const e = s.errors ?? {};
  return (
    <Kartu className="p-4">
      <form action={aksi} noValidate className="space-y-3" key={s.ok ? "ok" : "form"}>
        <h2 className="text-lg font-semibold">Catat biaya</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Isian id="kat" label="Kategori" error={e.category_id}>{(a) => (
            <select {...a} name="category_id" value={kat} onChange={(ev) => setKat(ev.target.value)} className={kelasIsian}><option value="">Pilih kategori</option>{kategori.map((k) => <option key={k.id} value={k.id}>{k.nama}{k.jenis === "prive" ? " (ambilan owner)" : ""}</option>)}</select>)}</Isian>
          <InputTeks id="tgl" name="tgl" type="date" label="Tanggal" defaultValue={hariIni} error={e.tgl} />
          <InputTeks id="jumlah" name="jumlah" type="number" inputMode="numeric" label="Jumlah (Rp)" error={e.jumlah} />
          <InputTeks id="catatan" name="catatan" label="Catatan" error={e.catatan} />
          {kendaraan.length > 0 && (
            <Isian id="kendaraan" label="Kendaraan (opsional)" error={e.vehicle_id}>{(a) => (
              <select {...a} name="vehicle_id" defaultValue="" className={kelasIsian}><option value="">Bukan biaya kendaraan</option>{kendaraan.map((k) => <option key={k.id} value={k.id}>{k.nama}{k.plat ? ` (${k.plat})` : ""}</option>)}</select>)}</Isian>
          )}
          <InputTeks id="penerima" name="penerima" label="Untuk siapa (opsional)" error={e.penerima} hint="Nama karyawan untuk gaji, atau pemilik untuk prive." />
        </div>
        {prive && <Pesan nada="warn">Prive adalah uang yang diambil pemilik. Dicatat terpisah dan tidak mengurangi laba usaha.</Pesan>}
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

export function FormKendaraan({ kendaraan }: { kendaraan: Array<{ id: string; nama: string; plat: string | null; aktif: boolean }> }) {
  const [s, aksi] = useActionState<Status, FormData>(tambahKendaraan, {});
  return (
    <section aria-labelledby="kendaraan-h" className="space-y-2">
      <h2 id="kendaraan-h" className="text-lg font-semibold">Kendaraan</h2>
      <form action={aksi} className="flex flex-wrap items-end gap-2" key={s.ok ? "ok" : "form"}>
        <InputTeks id="nama-kend" name="nama" label="Nama kendaraan" error={s.errors?.nama} className="w-56" />
        <InputTeks id="plat-kend" name="plat" label="Plat (opsional)" error={s.errors?.plat} className="w-40" />
        <Tombol type="submit" varian="sekunder" menyimpan>Tambah kendaraan</Tombol>
        {s.error && <span role="alert" className="pb-3 text-sm text-crit">{s.error}</span>}
      </form>
      {kendaraan.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {kendaraan.map((k) => <BarisKendaraan key={k.id} k={k} />)}
        </ul>
      )}
    </section>
  );
}

function BarisKendaraan({ k }: { k: { id: string; nama: string; plat: string | null; aktif: boolean } }) {
  const [s, aksi] = useActionState<Status, FormData>(ubahAktifKendaraan, {});
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-2">
      <span className="min-w-0 flex-1 basis-40"><span className="font-medium">{k.nama}</span>{k.plat && <span className="ml-2 text-xs text-muted">{k.plat}</span>}{!k.aktif && <span className="ml-2 text-xs text-muted">(nonaktif)</span>}</span>
      <form action={aksi}>
        <input type="hidden" name="id" value={k.id} /><input type="hidden" name="aktif" value={k.aktif ? "0" : "1"} />
        <Tombol type="submit" varian="polos" menyimpan aria-label={`${k.aktif ? "Nonaktifkan" : "Aktifkan"} ${k.nama}`}>{k.aktif ? "Nonaktifkan" : "Aktifkan"}</Tombol>
      </form>
      {s.error && <span role="alert" className="text-xs text-crit">{s.error}</span>}
    </li>
  );
}

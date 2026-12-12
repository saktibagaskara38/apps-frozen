"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { buatKontrakSewa, catatTrip, terbitkanTagihanSewa, ubahAktifKontrak, ubahBiayaTrip } from "./aksi";

type Pelanggan = Array<{ id: string; nama: string }>;
const Pilih = ({ id, label, nama, error, children }: { id: string; label: string; nama: string; error?: string; children: React.ReactNode }) => (
  <Isian id={id} label={label} error={error}>{(a) => <select {...a} name={nama} defaultValue="" className={kelasIsian}>{children}</select>}</Isian>
);

export function FormKontrak({ pelanggan }: { pelanggan: Pelanggan }) {
  const [s, aksi] = useActionState<Status, FormData>(buatKontrakSewa, {});
  const e = s.errors ?? {};
  return (
    <Kartu className="p-4">
      <form action={aksi} noValidate className="space-y-3" key={s.ok ? "ok" : "form"}>
        <h2 className="text-lg font-semibold">Kontrak sewa baru</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Pilih id="k-pel" label="Pelanggan" nama="customer_id" error={e.customer_id}><option value="">Pilih pelanggan</option>{pelanggan.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</Pilih>
          <InputTeks id="k-nama" name="nama" label="Nama sewa" error={e.nama} hint="Mis. Cold storage ruang 2." />
          <InputTeks id="k-tetap" name="tarif_tetap" type="number" inputMode="numeric" label="Tarif tetap per bulan (Rp)" error={e.tarif_tetap} hint="Kosongkan bila hanya per volume." />
          <Pilih id="k-satuan" label="Satuan volume" nama="satuan" error={e.satuan}><option value="kg">kg</option><option value="karton">karton</option><option value="pallet">pallet</option><option value="m3">m³</option></Pilih>
          <InputTeks id="k-per" name="tarif_per_satuan" type="number" inputMode="numeric" label="Tarif per satuan per bulan (Rp)" error={e.tarif_per_satuan} hint="Kosongkan bila tarif tetap saja." />
          <InputTeks id="k-cat" name="catatan" label="Catatan (opsional)" error={e.catatan} />
        </div>
        {s.error && <Pesan nada="crit">{s.error}</Pesan>}
        {s.ok && <Pesan nada="ok">Kontrak tersimpan.</Pesan>}
        <Tombol type="submit" menyimpan>Simpan kontrak</Tombol>
      </form>
    </Kartu>
  );
}

export function FormTagihanSewa({ kontrakId, satuan, adaVolume, bulan }: { kontrakId: string; satuan: string; adaVolume: boolean; bulan: string }) {
  const [s, aksi] = useActionState<Status, FormData>(terbitkanTagihanSewa, {});
  const e = s.errors ?? {};
  return (
    <form action={aksi} noValidate className="space-y-2" key={s.ok ? "ok" : "form"}>
      <input type="hidden" name="contract_id" value={kontrakId} />
      <div className="flex flex-wrap items-end gap-2">
        <InputTeks id={`p-${kontrakId}`} name="periode" type="month" label="Bulan tagihan" defaultValue={bulan} error={e.periode} className="w-44" />
        {adaVolume && <InputTeks id={`q-${kontrakId}`} name="qty" type="number" inputMode="decimal" step="any" label={`Volume (${satuan})`} error={e.qty} className="w-36" />}
        <Tombol type="submit" menyimpan>Terbitkan tagihan</Tombol>
      </div>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Pesan nada="ok">Tagihan terbit dan masuk piutang.</Pesan>}
    </form>
  );
}

export function TombolAktifKontrak({ id, aktif }: { id: string; aktif: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(ubahAktifKontrak, {});
  return (
    <form action={aksi}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="aktif" value={aktif ? "0" : "1"} />
      <Tombol type="submit" varian="sekunder" menyimpan>{aktif ? "Nonaktifkan" : "Aktifkan"}</Tombol>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
    </form>
  );
}

export function FormTrip({ pelanggan, kendaraan, hariIni }: { pelanggan: Pelanggan; kendaraan: Array<{ id: string; nama: string; plat: string | null }>; hariIni: string }) {
  const [s, aksi] = useActionState<Status, FormData>(catatTrip, {});
  const e = s.errors ?? {};
  return (
    <Kartu className="p-4">
      <form action={aksi} noValidate className="space-y-3" key={s.ok ? "ok" : "form"}>
        <h2 className="text-lg font-semibold">Catat trip ekspedisi</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Pilih id="t-pel" label="Pelanggan" nama="customer_id" error={e.customer_id}><option value="">Pilih pelanggan</option>{pelanggan.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</Pilih>
          <InputTeks id="t-tgl" name="tgl" type="date" label="Tanggal trip" defaultValue={hariIni} error={e.tgl} />
          <InputTeks id="t-tagihan" name="tagihan" type="number" inputMode="numeric" label="Tagihan ke pelanggan (Rp)" error={e.tagihan} />
          <InputTeks id="t-asal" name="asal" label="Asal" error={e.asal} />
          <InputTeks id="t-tujuan" name="tujuan" label="Tujuan" error={e.tujuan} />
          <Pilih id="t-kend" label="Kendaraan (opsional)" nama="vehicle_id" error={e.vehicle_id}><option value="">Tanpa kendaraan</option>{kendaraan.map((k) => <option key={k.id} value={k.id}>{k.nama}{k.plat ? ` (${k.plat})` : ""}</option>)}</Pilih>
          <InputTeks id="t-sopir" name="sopir" label="Sopir (opsional)" error={e.sopir} />
          <InputTeks id="t-uj" name="uang_jalan" type="number" inputMode="numeric" label="Uang jalan (Rp)" error={e.uang_jalan} />
          <InputTeks id="t-bbm" name="bbm" type="number" inputMode="numeric" label="BBM (Rp)" error={e.bbm} />
          <InputTeks id="t-fee" name="fee" type="number" inputMode="numeric" label="Fee (Rp)" error={e.fee} />
          <InputTeks id="t-lain" name="biaya_lain" type="number" inputMode="numeric" label="Biaya lain (Rp)" error={e.biaya_lain} />
          <InputTeks id="t-jt" name="jatuh_tempo" type="date" label="Jatuh tempo (opsional)" error={e.jatuh_tempo} />
          <InputTeks id="t-cat" name="catatan" label="Catatan (opsional)" error={e.catatan} />
        </div>
        {s.error && <Pesan nada="crit">{s.error}</Pesan>}
        {s.ok && <Pesan nada="ok">Trip tercatat dan faktur terbit.</Pesan>}
        <Tombol type="submit" menyimpan>Simpan trip dan terbitkan faktur</Tombol>
      </form>
    </Kartu>
  );
}

export function FormBiayaTrip({ id, uangJalan, bbm, fee, biayaLain }: { id: string; uangJalan: number; bbm: number; fee: number; biayaLain: number }) {
  const [s, aksi] = useActionState<Status, FormData>(ubahBiayaTrip, {});
  const e = s.errors ?? {};
  return (
    <form action={aksi} noValidate className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-2">
        <InputTeks id={`uj-${id}`} name="uang_jalan" type="number" inputMode="numeric" label="Uang jalan" defaultValue={uangJalan} error={e.uang_jalan} className="w-32" />
        <InputTeks id={`bb-${id}`} name="bbm" type="number" inputMode="numeric" label="BBM" defaultValue={bbm} error={e.bbm} className="w-32" />
        <InputTeks id={`fe-${id}`} name="fee" type="number" inputMode="numeric" label="Fee" defaultValue={fee} error={e.fee} className="w-32" />
        <InputTeks id={`la-${id}`} name="biaya_lain" type="number" inputMode="numeric" label="Biaya lain" defaultValue={biayaLain} error={e.biaya_lain} className="w-32" />
        <Tombol type="submit" varian="sekunder" menyimpan>Simpan biaya</Tombol>
      </div>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Pesan nada="ok">Biaya trip diperbarui.</Pesan>}
    </form>
  );
}

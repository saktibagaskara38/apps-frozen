"use client";

import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatBerat } from "@/lib/format";
import { koreksiStok, pindahStok } from "./aksi";

type Karton = { id: string; berat_gram: number };
type Props = { batchId: string; locationId: string; saldo: number; catchWeight: boolean; kartons: Karton[]; lokasiLain: Array<{ id: string; label: string }> };

function DaftarKarton({ kartons, nama, petunjuk }: { kartons: Karton[]; nama: string; petunjuk: string }) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-medium">{petunjuk}</legend>
      <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
        {kartons.map((k) => (
          <label key={k.id} className="flex min-h-11 items-center gap-2 rounded-md border border-line px-3 text-sm">
            <input type="checkbox" name={nama} value={k.id} className="size-5" /> {formatBerat(k.berat_gram)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FormPindah({ batchId, locationId, saldo, catchWeight, kartons, lokasiLain }: Props) {
  const [s, aksi] = useActionState<Status, FormData>(pindahStok, {});
  return (
    <form action={aksi} noValidate className="space-y-3">
      <input type="hidden" name="batch_id" value={batchId} /><input type="hidden" name="from" value={locationId} />
      <Isian id={`to-${batchId}-${locationId}`} label="Pindah ke lokasi" error={s.errors?.to}>
        {(a) => <select {...a} name="to" defaultValue="" className={kelasIsian}><option value="" disabled>Pilih lokasi tujuan</option>{lokasiLain.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>}
      </Isian>
      {catchWeight ? (
        <>
          <DaftarKarton kartons={kartons} nama="carton_ids" petunjuk="Pilih karton yang dipindah" />
          {s.errors?.qty && <p role="alert" className="text-xs font-medium text-crit">{s.errors.qty}</p>}
        </>
      ) : (
        <InputTeks id={`qty-${batchId}-${locationId}`} name="qty" type="number" inputMode="numeric" label={`Jumlah (pack), maksimal ${saldo}`} error={s.errors?.qty} />
      )}
      <InputTeks id={`cat-${batchId}-${locationId}`} name="catatan" label="Catatan (opsional)" />
      <Tombol type="submit" menyimpan>Pindahkan</Tombol>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Pesan nada="ok">Stok dipindahkan.</Pesan>}
    </form>
  );
}

function FormKoreksi({ batchId, locationId, saldo, catchWeight, kartons }: Props) {
  const [s, aksi] = useActionState<Status, FormData>(koreksiStok, {});
  const [jenis, setJenis] = useState<"opname" | "buang">("opname");
  return (
    <form action={aksi} noValidate className="space-y-3">
      <input type="hidden" name="batch_id" value={batchId} /><input type="hidden" name="location_id" value={locationId} />
      <Isian id={`jenis-${batchId}-${locationId}`} label="Tindakan" error={s.errors?.jenis}>
        {(a) => (
          <select {...a} name="jenis" value={jenis} onChange={(e) => setJenis(e.target.value as "opname" | "buang")} className={kelasIsian}>
            <option value="opname">Hitung fisik (opname)</option>
            <option value="buang">Buang (kedaluwarsa atau rusak)</option>
          </select>
        )}
      </Isian>
      <InputTeks id={`k-qty-${batchId}-${locationId}`} name="qty" type="number" inputMode="numeric"
        label={jenis === "opname" ? `Hasil hitung fisik (sistem: ${saldo} ${catchWeight ? "karton" : "pack"})` : `Jumlah dibuang (${catchWeight ? "karton" : "pack"})`} error={s.errors?.qty} />
      {catchWeight && <DaftarKarton kartons={kartons} nama="carton_ids" petunjuk={jenis === "opname" ? "Karton yang tidak ditemukan (sebanyak selisih)" : "Karton yang dibuang"} />}
      <InputTeks id={`alasan-${batchId}-${locationId}`} name="alasan" label="Alasan (wajib)" error={s.errors?.alasan} />
      <Tombol type="submit" menyimpan varian={jenis === "buang" ? "bahaya" : "utama"}>{jenis === "buang" ? "Buang stok" : "Simpan hasil hitung"}</Tombol>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Pesan nada="ok">Koreksi tersimpan.</Pesan>}
    </form>
  );
}

export function AksiBaris(props: Props) {
  const [mode, setMode] = useState<"pindah" | "koreksi">("koreksi");
  const tab = (a: boolean) => `min-h-11 px-4 text-sm font-medium border-b-2 ${a ? "border-accent text-ink" : "border-transparent text-muted"}`;
  return (
    <div className="space-y-3 pt-3">
      <div role="tablist" aria-label="Tindakan stok" className="flex border-b border-line">
        <button type="button" role="tab" aria-selected={mode === "koreksi"} className={tab(mode === "koreksi")} onClick={() => setMode("koreksi")}>Hitung fisik / buang</button>
        <button type="button" role="tab" aria-selected={mode === "pindah"} className={tab(mode === "pindah")} onClick={() => setMode("pindah")}>Pindah lokasi</button>
      </div>
      {mode === "pindah" ? <FormPindah {...props} /> : <FormKoreksi {...props} />}
    </div>
  );
}

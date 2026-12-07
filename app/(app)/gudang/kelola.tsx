"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanGudang, simpanLokasi } from "./aksi";

type Lokasi = { id: string; kode: string; nama: string; tipe: "normal" | "karantina"; aktif: boolean };
type Gudang = { id: string; nama: string; alamat: string | null; aktif: boolean; locations: Lokasi[] };

function FormLokasi({ gudangId, l }: { gudangId: string; l?: Lokasi }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanLokasi, {});
  const e = s.errors ?? {};
  const k = `${gudangId}-${l?.id ?? "baru"}`;
  return (
    <form action={aksi} noValidate className="space-y-2 py-3">
      <input type="hidden" name="warehouse_id" value={gudangId} />
      {l && <input type="hidden" name="id" value={l.id} />}
      <div className="flex flex-wrap items-end gap-3">
        <InputTeks id={`kode-${k}`} name="kode" label="Kode" defaultValue={l?.kode} error={e.kode} className="w-28" />
        <InputTeks id={`nama-${k}`} name="nama" label="Nama lokasi" defaultValue={l?.nama} error={e.nama} className="min-w-0 flex-1 basis-40" />
        <Isian id={`tipe-${k}`} label="Tipe" error={e.tipe}>
          {(a) => <select {...a} name="tipe" defaultValue={l?.tipe ?? "normal"} className={kelasIsian}><option value="normal">Normal</option><option value="karantina">Karantina (tidak dijual)</option></select>}
        </Isian>
        {l && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={l.aktif} className="size-5" /> Aktif</label>}
        <Tombol type="submit" varian={l ? "sekunder" : "utama"} menyimpan>{l ? "Simpan" : "Tambah lokasi"}</Tombol>
      </div>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Lencana nada="ok">Tersimpan</Lencana>}
    </form>
  );
}

function FormGudang({ g }: { g?: Gudang }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanGudang, {});
  const e = s.errors ?? {};
  const k = g?.id ?? "baru";
  return (
    <form action={aksi} noValidate className="space-y-2">
      {g && <input type="hidden" name="id" value={g.id} />}
      <div className="flex flex-wrap items-end gap-3">
        <InputTeks id={`gnama-${k}`} name="nama" label="Nama gudang" defaultValue={g?.nama} error={e.nama} className="min-w-0 flex-1 basis-48" />
        <InputTeks id={`galamat-${k}`} name="alamat" label="Alamat" defaultValue={g?.alamat ?? ""} error={e.alamat} className="min-w-0 flex-1 basis-48" />
        {g && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={g.aktif} className="size-5" /> Aktif</label>}
        <Tombol type="submit" varian={g ? "sekunder" : "utama"} menyimpan>{g ? "Simpan gudang" : "Tambah gudang"}</Tombol>
      </div>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Lencana nada="ok">Tersimpan</Lencana>}
    </form>
  );
}

export function KelolaGudang({ daftar }: { daftar: Gudang[] }) {
  return (
    <div className="space-y-4">
      <Kartu className="p-4"><FormGudang /></Kartu>
      {daftar.map((g) => (
        <Kartu key={g.id} className="p-4">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">{g.nama} {!g.aktif && <Lencana nada="warn">Nonaktif</Lencana>}</h2>
          <FormGudang g={g} />
          <h3 className="mt-5 text-sm font-semibold">Lokasi (zona atau rak)</h3>
          <ul className="divide-y divide-line">
            {g.locations.map((l) => <li key={l.id}><FormLokasi gudangId={g.id} l={l} /></li>)}
            <li><FormLokasi gudangId={g.id} /></li>
          </ul>
        </Kartu>
      ))}
    </div>
  );
}

"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanPemasok } from "./aksi";

type Pemasok = { id: string; nama: string; kontak: string | null; telp: string | null; alamat: string | null; aktif: boolean };

function Form({ p, bolehUbah }: { p?: Pemasok; bolehUbah: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanPemasok, {});
  const e = s.errors ?? {};
  const k = p?.id ?? "baru";
  return (
    <form action={aksi} noValidate className="space-y-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <fieldset disabled={!bolehUbah} className="grid gap-3 sm:grid-cols-2">
        <InputTeks id={`nama-${k}`} name="nama" label="Nama pemasok" defaultValue={p?.nama} error={e.nama} />
        <InputTeks id={`kontak-${k}`} name="kontak" label="Nama kontak" defaultValue={p?.kontak ?? ""} error={e.kontak} />
        <InputTeks id={`telp-${k}`} name="telp" type="tel" label="Telepon" defaultValue={p?.telp ?? ""} error={e.telp} />
        <InputTeks id={`alamat-${k}`} name="alamat" label="Alamat" defaultValue={p?.alamat ?? ""} error={e.alamat} />
        {p && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={p.aktif} className="size-5" /> Aktif</label>}
      </fieldset>
      {bolehUbah && <Tombol type="submit" varian={p ? "sekunder" : "utama"} menyimpan>{p ? "Simpan" : "Tambah pemasok"}</Tombol>}
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Lencana nada="ok">Tersimpan</Lencana>}
    </form>
  );
}

export function KelolaPemasok({ daftar, bolehUbah }: { daftar: Pemasok[]; bolehUbah: boolean }) {
  return (
    <div className="space-y-4">
      {bolehUbah && <Kartu className="p-4"><h2 className="mb-3 text-lg font-semibold">Pemasok baru</h2><Form bolehUbah /></Kartu>}
      {daftar.length === 0 ? <p className="text-sm text-muted">Belum ada pemasok.</p> : (
        <Kartu>
          <ul className="divide-y divide-line">
            {daftar.map((p) => (
              <li key={p.id} className="p-4">
                <details>
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 font-medium">{p.nama}{!p.aktif && <Lencana nada="warn">Nonaktif</Lencana>}
                    <span className="text-sm font-normal text-muted">{p.telp ?? ""}</span></summary>
                  <div className="pt-3"><Form p={p} bolehUbah={bolehUbah} /></div>
                </details>
              </li>
            ))}
          </ul>
        </Kartu>
      )}
    </div>
  );
}

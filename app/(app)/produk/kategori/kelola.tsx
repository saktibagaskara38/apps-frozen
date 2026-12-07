"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanKategori } from "../aksi";

type Kat = { id: string; nama: string; aktif: boolean };

function Baris({ k }: { k: Kat }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanKategori, {});
  return (
    <li className="space-y-2 p-4">
      <form action={aksi} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={k.id} />
        <InputTeks id={`nama-${k.id}`} name="nama" label="Nama" defaultValue={k.nama} error={s.errors?.nama} className="min-w-0 flex-1 basis-48" />
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={k.aktif} className="size-5" /> Aktif</label>
        <Tombol type="submit" varian="sekunder" menyimpan>Simpan</Tombol>
      </form>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Lencana nada="ok">Tersimpan</Lencana>}
    </li>
  );
}

export function KelolaKategori({ daftar, bolehUbah }: { daftar: Kat[]; bolehUbah: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanKategori, {});
  return (
    <div className="space-y-4">
      {bolehUbah && (
        <Kartu className="p-4">
          <form action={aksi} className="flex flex-wrap items-end gap-3">
            <InputTeks id="nama-baru" name="nama" label="Kategori baru" error={s.errors?.nama} className="min-w-0 flex-1 basis-48" />
            <Tombol type="submit" menyimpan>Tambah</Tombol>
          </form>
          {s.error && <div className="mt-2"><Pesan nada="crit">{s.error}</Pesan></div>}
        </Kartu>
      )}
      <Kartu>
        <ul className="divide-y divide-line">
          {daftar.map((k) => bolehUbah ? <Baris key={k.id} k={k} /> : (
            <li key={k.id} className="flex items-center gap-2 p-4">{k.nama} {!k.aktif && <Lencana nada="warn">Nonaktif</Lencana>}</li>
          ))}
        </ul>
      </Kartu>
    </div>
  );
}

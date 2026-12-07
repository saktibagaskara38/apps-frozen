"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanTemplat } from "./aksi";

type T = { id?: string; kode: string; nama: string; isi: string; aktif: boolean; urutan: number };

export function FormTemplat({ t }: { t: T }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanTemplat, {});
  const e = s.errors ?? {};
  const k = t.id ?? "baru";
  return (
    <Kartu className="p-4">
      <form action={aksi} noValidate className="space-y-3">
        <input type="hidden" name="id" value={t.id ?? ""} />
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_6rem]">
          <InputTeks id={`nama-${k}`} name="nama" label="Nama templat" defaultValue={t.nama} error={e.nama} />
          <InputTeks id={`kode-${k}`} name="kode" label="Kode" defaultValue={t.kode} error={e.kode} hint="Huruf kecil, angka, garis bawah" readOnly={!!t.id} />
          <InputTeks id={`urut-${k}`} name="urutan" type="number" label="Urutan" defaultValue={t.urutan} error={e.urutan} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`isi-${k}`} className="block text-sm font-medium">Isi pesan</label>
          <textarea id={`isi-${k}`} name="isi" rows={5} defaultValue={t.isi} aria-invalid={e.isi ? true : undefined} className="block w-full rounded-md border border-line bg-surface p-3 text-base aria-[invalid=true]:border-crit" />
          {e.isi && <p className="text-xs font-medium text-crit">{e.isi}</p>}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={t.aktif} className="size-5" /> Aktif (muncul saat mengirim pengingat)</label>
        {s.error && <Pesan nada="crit">{s.error}</Pesan>}
        {s.ok && <Pesan nada="ok">Tersimpan.</Pesan>}
        <Tombol type="submit" menyimpan>Simpan templat</Tombol>
      </form>
    </Kartu>
  );
}

"use client";

import { useActionState } from "react";
import { Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanHargaDaftar } from "../aksi";

type Baris = { id: string; sku: string; nama: string; satuan: string; harga: number | null };

export function FormHarga({ daftarId, baris, bolehUbah }: { daftarId: string; baris: Baris[]; bolehUbah: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanHargaDaftar, {});
  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="price_list_id" value={daftarId} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Pesan nada="ok">Harga tersimpan.</Pesan>}
      <Kartu>
        <fieldset disabled={!bolehUbah}>
          <legend className="sr-only">Harga per produk</legend>
          <ul className="divide-y divide-line">
            {baris.map((b) => (
              <li key={b.id} className="flex flex-wrap items-end gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 basis-48"><span className="block break-words font-medium">{b.nama}</span><span className="text-xs text-muted">{b.sku} · per {b.satuan}</span></span>
                <Isian id={`h_${b.id}`} label="Harga (Rp)" error={s.errors?.[`h_${b.id}`]} className="w-40">
                  {(a) => <input {...a} name={`h_${b.id}`} type="number" inputMode="numeric" min={0} defaultValue={b.harga ?? ""} placeholder="Belum ada" className={kelasIsian} />}
                </Isian>
              </li>
            ))}
          </ul>
        </fieldset>
      </Kartu>
      {bolehUbah && <Tombol type="submit" menyimpan>Simpan harga</Tombol>}
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { tambahDaftarHarga } from "./aksi";

export function TambahDaftarHarga() {
  const [s, aksi] = useActionState<Status, FormData>(tambahDaftarHarga, {});
  return (
    <Kartu className="p-4">
      <form action={aksi} className="flex flex-wrap items-end gap-3">
        <InputTeks id="nama-dh" name="nama" label="Daftar harga baru" error={s.errors?.nama} className="min-w-0 flex-1 basis-48" />
        <Tombol type="submit" menyimpan>Tambah</Tombol>
      </form>
      {s.error && <div className="mt-2"><Pesan nada="crit">{s.error}</Pesan></div>}
    </Kartu>
  );
}

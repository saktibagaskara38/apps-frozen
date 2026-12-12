"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { simpanProyek, ubahAktifProyek } from "./aksi";

type Item = { id: string; nama: string; alamat: string | null; aktif: boolean };

function Ubah({ item, customerId }: { item: Item; customerId: string }) {
  const [s, aksi] = useActionState<Status, FormData>(ubahAktifProyek, {});
  return (
    <form action={aksi} className="flex items-center gap-2">
      <input type="hidden" name="id" value={item.id} /><input type="hidden" name="customer_id" value={customerId} />
      <input type="hidden" name="aktif" value={item.aktif ? "0" : "1"} />
      <Tombol type="submit" varian="polos" menyimpan aria-label={`${item.aktif ? "Nonaktifkan" : "Aktifkan"} proyek ${item.nama}`}>
        {item.aktif ? "Nonaktifkan" : "Aktifkan"}
      </Tombol>
      {s.error && <span role="alert" className="text-xs text-crit">{s.error}</span>}
    </form>
  );
}

export function Proyek({ customerId, items, bolehUbah }: { customerId: string; items: Item[]; bolehUbah: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanProyek, {});
  return (
    <section aria-labelledby="proyek" className="space-y-3">
      <h2 id="proyek" className="text-lg font-semibold">Proyek / lokasi</h2>
      <p className="text-sm text-muted">Satu pelanggan bisa punya beberapa proyek atau lokasi. Limit, tempo, harga, dan piutang tetap atas nama pelanggan ini; proyek hanya dipilih saat membuat order dan dicetak di surat jalan dan faktur.</p>
      {bolehUbah && (
        <Kartu className="p-4">
          <form action={aksi} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="customer_id" value={customerId} />
            <InputTeks id="proyek-nama" name="nama" label="Nama proyek / lokasi" error={s.errors?.nama} className="w-56" />
            <InputTeks id="proyek-alamat" name="alamat" label="Alamat (opsional)" error={s.errors?.alamat} className="min-w-0 flex-1 basis-56" />
            <Tombol type="submit" menyimpan>Tambah proyek</Tombol>
          </form>
          {s.error && <div className="mt-2"><Pesan nada="crit">{s.error}</Pesan></div>}
          {s.ok && <div className="mt-2"><Pesan nada="ok">Proyek tersimpan.</Pesan></div>}
        </Kartu>
      )}
      {items.length === 0 ? <p className="text-sm text-muted">Belum ada proyek atau lokasi.</p> : (
        <Kartu>
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block break-words font-medium">{i.nama}{!i.aktif && <span className="ml-2 text-xs text-muted">(nonaktif)</span>}</span>
                  {i.alamat && <span className="text-xs text-muted">{i.alamat}</span>}
                </span>
                {bolehUbah && <Ubah item={i} customerId={customerId} />}
              </li>
            ))}
          </ul>
        </Kartu>
      )}
    </section>
  );
}

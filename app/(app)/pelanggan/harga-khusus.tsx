"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatRupiah } from "@/lib/format";
import { hapusHargaKhusus, simpanHargaKhusus } from "./aksi";

type Item = { id: string; product_id: string; nama: string; sku: string; satuan: string; harga: number };

function Hapus({ item, customerId }: { item: Item; customerId: string }) {
  const [s, aksi] = useActionState<Status, FormData>(hapusHargaKhusus, {});
  return (
    <form action={aksi} className="flex items-center gap-2">
      <input type="hidden" name="id" value={item.id} /><input type="hidden" name="customer_id" value={customerId} />
      <Tombol type="submit" varian="polos" menyimpan aria-label={`Hapus harga khusus ${item.nama}`}>Hapus</Tombol>
      {s.error && <span role="alert" className="text-xs text-crit">{s.error}</span>}
    </form>
  );
}

export function HargaKhusus({ customerId, items, produk, bolehUbah }: {
  customerId: string; items: Item[]; produk: Array<{ id: string; nama: string; sku: string; satuan: string }>; bolehUbah: boolean;
}) {
  const [s, aksi] = useActionState<Status, FormData>(simpanHargaKhusus, {});
  return (
    <section aria-labelledby="hk" className="space-y-3">
      <h2 id="hk" className="text-lg font-semibold">Harga khusus</h2>
      <p className="text-sm text-muted">Harga di sini menggantikan daftar harga pelanggan untuk produk yang sama.</p>
      {bolehUbah && (
        <Kartu className="p-4">
          <form action={aksi} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="customer_id" value={customerId} />
            <Isian id="hk-produk" label="Produk" error={s.errors?.product_id} className="min-w-0 flex-1 basis-56">
              {(a) => (
                <select {...a} name="product_id" defaultValue="" className={kelasIsian}>
                  <option value="" disabled>Pilih produk</option>
                  {produk.map((p) => <option key={p.id} value={p.id}>{p.nama} ({p.sku}) · per {p.satuan}</option>)}
                </select>
              )}
            </Isian>
            <InputTeks id="hk-harga" name="harga" type="number" inputMode="numeric" label="Harga (Rp)" error={s.errors?.harga} className="w-40" />
            <Tombol type="submit" menyimpan>Simpan harga</Tombol>
          </form>
          {s.error && <div className="mt-2"><Pesan nada="crit">{s.error}</Pesan></div>}
          {s.ok && <div className="mt-2"><Pesan nada="ok">Harga khusus tersimpan.</Pesan></div>}
        </Kartu>
      )}
      {items.length === 0 ? <p className="text-sm text-muted">Belum ada harga khusus.</p> : (
        <Kartu>
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1 basis-48"><span className="block break-words font-medium">{i.nama}</span><span className="text-xs text-muted">{i.sku}</span></span>
                <span className="tabular-nums">{formatRupiah(i.harga)} / {i.satuan}</span>
                {bolehUbah && <Hapus item={i} customerId={customerId} />}
              </li>
            ))}
          </ul>
        </Kartu>
      )}
    </section>
  );
}

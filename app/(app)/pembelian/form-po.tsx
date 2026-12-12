"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { buatPO } from "./aksi";

type Produk = { id: string; nama: string; sku: string; tracking: "fixed" | "catch_weight"; merek: Array<{ id: string; nama: string }> };
type Baris = { product_id: string; brand_id: string; qty: string; harga: string };

export function FormPO({ pemasok, produk, hariIni }: { pemasok: Array<{ id: string; nama: string }>; produk: Produk[]; hariIni: string }) {
  const [s, aksi] = useActionState<Status, FormData>(buatPO, {});
  const [supplier, setSupplier] = useState("");
  const [tgl, setTgl] = useState(hariIni);
  const [tiba, setTiba] = useState("");
  const [catatan, setCatatan] = useState("");
  const [items, setItems] = useState<Baris[]>([{ product_id: "", brand_id: "", qty: "", harga: "" }]);
  const e = s.errors ?? {};
  const ubah = (i: number, k: keyof Baris, v: string) => setItems((a) => a.map((b, j) => {
    if (j !== i) return b;
    if (k !== "product_id") return { ...b, [k]: v };
    const m = produk.find((p) => p.id === v)?.merek ?? [];
    return { ...b, product_id: v, brand_id: m.length === 1 ? m[0]!.id : "" };
  }));
  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ supplier_id: supplier, tgl, tgl_perkiraan_tiba: tiba, catatan, items })} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <Kartu className="p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Isian id="supplier" label="Pemasok" error={e.supplier_id}>
            {(a) => (
              <select {...a} value={supplier} onChange={(ev) => setSupplier(ev.target.value)} className={kelasIsian}>
                <option value="">Pilih pemasok</option>
                {pemasok.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
              </select>
            )}
          </Isian>
          <InputTeks id="tgl" type="date" label="Tanggal PO" value={tgl} onChange={(ev) => setTgl(ev.target.value)} error={e.tgl} />
          <InputTeks id="tiba" type="date" label="Perkiraan tiba" value={tiba} onChange={(ev) => setTiba(ev.target.value)} error={e.tgl_perkiraan_tiba} />
          <div className="sm:col-span-3"><InputTeks id="catatan" label="Catatan" value={catatan} onChange={(ev) => setCatatan(ev.target.value)} error={e.catatan} /></div>
        </div>
      </Kartu>
      <Kartu className="p-4">
        <h2 className="mb-1 text-lg font-semibold">Barang yang dipesan</h2>
        <p className="mb-3 text-sm text-muted">Jumlah berat tetap dalam pack; berat variabel dalam karton. Harga beli per pack, atau per kg untuk berat variabel.</p>
        {e.items && <div className="mb-3"><Pesan nada="crit">{e.items}</Pesan></div>}
        <ul className="space-y-4">
          {items.map((b, i) => {
            const pr = produk.find((p) => p.id === b.product_id);
            return (
              <li key={i} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_11rem_8rem_10rem_auto] sm:items-end">
                <Isian id={`p-${i}`} label="Produk" error={e[`items.${i}.product_id`]}>
                  {(a) => (
                    <select {...a} value={b.product_id} onChange={(ev) => ubah(i, "product_id", ev.target.value)} className={kelasIsian}>
                      <option value="">Pilih produk</option>
                      {produk.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
                    </select>
                  )}
                </Isian>
                <Isian id={`m-${i}`} label="Merek" error={e[`items.${i}.brand_id`]}>
                  {(a) => (
                    <select {...a} value={b.brand_id} disabled={!pr} onChange={(ev) => ubah(i, "brand_id", ev.target.value)} className={kelasIsian}>
                      <option value="">{pr ? "Pilih merek" : "Pilih produk dulu"}</option>
                      {(pr?.merek ?? []).map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
                    </select>
                  )}
                </Isian>
                <InputTeks id={`q-${i}`} type="number" inputMode="numeric" label={pr?.tracking === "catch_weight" ? "Jumlah (karton)" : "Jumlah (pack)"} value={b.qty} onChange={(ev) => ubah(i, "qty", ev.target.value)} error={e[`items.${i}.qty`]} />
                <InputTeks id={`h-${i}`} type="number" inputMode="numeric" label={pr?.tracking === "catch_weight" ? "Harga beli / kg" : "Harga beli / pack"} value={b.harga} onChange={(ev) => ubah(i, "harga", ev.target.value)} error={e[`items.${i}.harga`]} hint="Boleh diisi nanti" />
                <Tombol type="button" varian="polos" aria-label={`Hapus baris ${i + 1}`} disabled={items.length === 1} onClick={() => setItems((a) => a.filter((_, j) => j !== i))}><Trash2 size={18} aria-hidden /></Tombol>
              </li>
            );
          })}
        </ul>
        <Tombol type="button" varian="sekunder" className="mt-3" onClick={() => setItems((a) => [...a, { product_id: "", brand_id: "", qty: "", harga: "" }])}><Plus size={16} aria-hidden /> Tambah barang</Tombol>
      </Kartu>
      <Tombol type="submit" menyimpan>Simpan PO</Tombol>
    </form>
  );
}

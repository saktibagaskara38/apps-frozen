"use client";

import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { buatRetur } from "./aksi";

type Item = { id: string; deskripsi: string; batch: string | null; maks: number; catchWeight: boolean };
type Baris = { qty: string; berat_text: string; nasib: string };

export function FormRetur({ invoiceId, items }: { invoiceId: string; items: Item[] }) {
  const [s, aksi] = useActionState<Status, FormData>(buatRetur, {});
  const [alasan, setAlasan] = useState("");
  const [catatan, setCatatan] = useState("");
  const [baris, setBaris] = useState<Baris[]>(items.map(() => ({ qty: "", berat_text: "", nasib: "kembali_stok" })));
  const e = s.errors ?? {};
  const ubah = (i: number, k: keyof Baris, v: string) => setBaris((a) => a.map((b, j) => (j === i ? { ...b, [k]: v } : b)));
  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ invoice_id: invoiceId, alasan, catatan, items: items.map((it, i) => ({ invoice_item_id: it.id, qty: baris[i]?.qty || 0, berat_text: baris[i]?.berat_text ?? "", nasib: baris[i]?.nasib ?? "kembali_stok" })) })} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <Kartu className="p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Isian id="alasan" label="Alasan retur" error={e.alasan}>{(a) => (
            <select {...a} value={alasan} onChange={(ev) => setAlasan(ev.target.value)} className={kelasIsian}>
              <option value="">Pilih alasan</option><option value="rusak">Rusak</option><option value="mencair">Mencair</option><option value="salah_kirim">Salah kirim</option><option value="kedaluwarsa">Kedaluwarsa</option>
            </select>)}</Isian>
          <InputTeks id="catatan" label="Catatan" value={catatan} onChange={(ev) => setCatatan(ev.target.value)} error={e.catatan} />
        </div>
      </Kartu>
      <Kartu className="p-4">
        <h2 className="mb-3 text-lg font-semibold">Barang yang diretur</h2>
        <ul className="space-y-4">
          {items.map((it, i) => (
            <li key={it.id} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_7rem_8rem_11rem] sm:items-end">
              <p className="text-sm"><span className="font-medium">{it.deskripsi}</span><br /><span className="text-muted">Batch {it.batch ?? "-"} · bisa diretur {it.maks} {it.catchWeight ? "karton" : "pack"}</span></p>
              <InputTeks id={`q-${i}`} type="number" inputMode="numeric" label="Jumlah" disabled={it.maks <= 0} value={baris[i]?.qty ?? ""} onChange={(ev) => ubah(i, "qty", ev.target.value)} error={e[`items.${i}.qty`]} />
              {it.catchWeight ? <InputTeks id={`w-${i}`} inputMode="decimal" label="Berat (kg)" hint="Kosong = proporsional" value={baris[i]?.berat_text ?? ""} onChange={(ev) => ubah(i, "berat_text", ev.target.value)} error={e[`items.${i}.berat_text`]} /> : <div className="hidden sm:block" />}
              <Isian id={`n-${i}`} label="Nasib barang">{(a) => (
                <select {...a} value={baris[i]?.nasib ?? "kembali_stok"} onChange={(ev) => ubah(i, "nasib", ev.target.value)} className={kelasIsian}>
                  <option value="kembali_stok">Kembali ke stok</option><option value="karantina">Karantina</option><option value="dibuang">Dibuang</option>
                </select>)}</Isian>
            </li>
          ))}
        </ul>
      </Kartu>
      <Tombol type="submit" menyimpan>Buat retur dan credit note</Tombol>
    </form>
  );
}

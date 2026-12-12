"use client";

import { useActionState } from "react";
import { PackagePlus } from "lucide-react";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import { kelasIsian } from "@/components/ui/isian";
import { buatPODariSaran } from "@/app/(app)/pembelian/aksi";
import type { Status } from "@/lib/aksi/util";
import type { SaranPemasok } from "@/lib/pembelian/restok";

function Kelompok({ g, pemasok, satuan }: { g: SaranPemasok; pemasok: Array<{ id: string; nama: string }>; satuan: Record<string, string> }) {
  const [s, aksi] = useActionState<Status, FormData>(buatPODariSaran, {});
  const items = g.baris.map((b) => ({ product_id: b.product_id, brand_id: b.brand_id, qty: b.qty, harga: b.harga }));
  return (
    <form action={aksi} className="space-y-3 p-4">
      <input type="hidden" name="payload" value={JSON.stringify({ items })} />
      {g.supplier_id && <input type="hidden" name="supplier_id" value={g.supplier_id} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{g.nama ?? "Belum pernah dipesan (pilih pemasok)"}</h3>
        <span className="text-xs text-muted">{g.baris.length} produk</span>
      </div>
      <ul className="space-y-1.5 text-sm">
        {g.baris.map((b) => (
          <li key={b.product_id} className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0 break-words">{b.produk}{b.merek && <span className="text-muted"> · {b.merek}</span>}</span>
            <span className="tabular-nums text-muted">stok {b.saldo} / min {b.min} → pesan <b className="text-ink">{b.qty} {satuan[b.product_id] ?? "pack"}</b></span>
          </li>
        ))}
      </ul>
      {!g.supplier_id && (
        <select name="supplier_id" aria-label="Pemasok" defaultValue="" className={kelasIsian}>
          <option value="">Pilih pemasok</option>
          {pemasok.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
        </select>
      )}
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <Tombol type="submit" menyimpan><PackagePlus size={16} aria-hidden /> Buat PO draft</Tombol>
    </form>
  );
}

/** Saran restok: produk di bawah minimum per pemasok. Satu ketukan membuat PO draft. */
export function SaranRestok({ saran, pemasok, satuan, ringkas = false }: {
  saran: SaranPemasok[]; pemasok: Array<{ id: string; nama: string }>; satuan: Record<string, string>; ringkas?: boolean;
}) {
  if (!saran.length) return null;
  const tampil = ringkas ? saran.slice(0, 3) : saran;
  return (
    <section aria-label="Saran restok" className="space-y-2">
      <div>
        <h2 className="text-lg font-semibold">Perlu restok</h2>
        <p className="text-sm text-muted">Produk di bawah stok minimum, dikelompokkan per pemasok langganan. Jumlah mengikuti pesanan terakhir.</p>
      </div>
      <Kartu className="divide-y divide-line">{tampil.map((g) => <Kelompok key={g.supplier_id ?? "tanpa"} g={g} pemasok={pemasok} satuan={satuan} />)}</Kartu>
    </section>
  );
}

"use client";

import { useActionState, useState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatTanggal } from "@/lib/format";
import { konfirmasiPicking } from "./aksi";

export type BarisPick = { id: string; nama: string; sku: string; merek: string; tracking: "fixed" | "catch_weight"; qty: number };
export type UsulPick = { order_item_id: string; batch_id: string | null; nomor_batch: string | null; tgl_kedaluwarsa: string | null; location_id: string | null; carton_id: string | null; qty_dasar: number; berat_gram: number; kurang: number };
type Pick = { order_item_id: string; batch_id: string; nomor_batch: string; tgl: string; location_id: string | null; carton_id: string | null; qty_dasar: number; berat_text: string; alasan_ganti_batch: string };

/** Berat usulan karton (gram) -> teks kg dengan koma, mis. 10200 -> "10,2". */
const kgTeks = (g: number) => (g / 1000).toString().replace(".", ",");

export function FormPicking({ orderId, baris, usul }: { orderId: string; baris: BarisPick[]; usul: UsulPick[] }) {
  const [s, aksi] = useActionState<Status, FormData>(konfirmasiPicking, {});
  const [picks, setPicks] = useState<Pick[]>(() =>
    usul.filter((u) => u.batch_id).map((u) => ({
      order_item_id: u.order_item_id, batch_id: u.batch_id!, nomor_batch: u.nomor_batch ?? "", tgl: u.tgl_kedaluwarsa ?? "",
      location_id: u.location_id, carton_id: u.carton_id, qty_dasar: u.qty_dasar, berat_text: u.carton_id ? kgTeks(u.berat_gram) : "", alasan_ganti_batch: "",
    })));
  const kurang = (id: string) => usul.find((u) => u.order_item_id === id && !u.batch_id)?.kurang ?? 0;
  const ubah = (idx: number, k: keyof Pick, v: string) => setPicks((a) => a.map((p, j) => (j === idx ? { ...p, [k]: v } : p)));
  const e = s.errors ?? {};
  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ order_id: orderId, picks: picks.map((p) => ({ order_item_id: p.order_item_id, batch_id: p.batch_id, location_id: p.location_id, carton_id: p.carton_id, qty_dasar: p.qty_dasar, berat_text: p.berat_text, alasan_ganti_batch: p.alasan_ganti_batch })) })} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <p className="text-sm text-muted">Barang diusulkan berurutan dari batch yang paling dulu kedaluwarsa (FEFO). Untuk berat variabel, cek dan ubah berat timbang tiap karton bila berbeda.</p>
      {baris.map((b) => {
        const milik = picks.map((p, idx) => ({ p, idx })).filter((x) => x.p.order_item_id === b.id);
        const kk = kurang(b.id);
        const jumlah = milik.reduce((a, x) => a + x.p.qty_dasar, 0);
        return (
          <Kartu key={b.id} className="p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{b.nama}</h2><span className="text-xs text-muted">{b.sku} · Merek {b.merek}</span>
              <span className="ml-auto text-sm tabular-nums">{jumlah} / {b.qty} {b.tracking === "catch_weight" ? "karton" : "pack"}</span>
            </div>
            {kk > 0 && <Pesan nada="warn">Stok merek {b.merek} tidak cukup: kurang {kk} {b.tracking === "catch_weight" ? "karton" : "pack"}. Konfirmasi hanya akan memuat yang tersedia, atau terima barang dulu.</Pesan>}
            <ul className="mt-3 space-y-3">
              {milik.map(({ p, idx }) => (
                <li key={idx} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-end">
                  <p className="text-sm"><span className="font-medium">Batch {p.nomor_batch}</span><br /><span className="text-muted">Kedaluwarsa {p.tgl ? formatTanggal(p.tgl) : "-"}</span></p>
                  {b.tracking === "catch_weight"
                    ? <InputTeks id={`w-${idx}`} inputMode="decimal" label="Berat timbang (kg)" value={p.berat_text} onChange={(ev) => ubah(idx, "berat_text", ev.target.value)} error={e[`picks.${idx}.berat_text`]} />
                    : <InputTeks id={`q-${idx}`} type="number" inputMode="numeric" label="Jumlah (pack)" value={String(p.qty_dasar)} onChange={(ev) => ubah(idx, "qty_dasar", ev.target.value)} error={e[`picks.${idx}.qty_dasar`]} />}
                  <InputTeks id={`a-${idx}`} label="Alasan ganti batch (bila tidak FEFO)" value={p.alasan_ganti_batch} onChange={(ev) => ubah(idx, "alasan_ganti_batch", ev.target.value)} />
                  <Tombol type="button" varian="polos" onClick={() => setPicks((a) => a.filter((_, j) => j !== idx))}>Lepas</Tombol>
                </li>
              ))}
              {!milik.length && <li><Lencana nada="warn">Belum ada barang dipilih</Lencana></li>}
            </ul>
          </Kartu>
        );
      })}
      <Tombol type="submit" menyimpan disabled={!picks.length}>Konfirmasi picking dan buat surat jalan</Tombol>
    </form>
  );
}

"use client";

import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { konfirmasiPicking } from "./aksi";

export type BarisPick = { id: string; nama: string; sku: string; merek: string; tracking: "fixed" | "catch_weight"; qty: number; bolehBelumTercatat: boolean };
export type PemasokPilihan = { id: string; nama: string };
export type UsulPick = { order_item_id: string; batch_id: string | null; nomor_batch: string | null; tgl_kedaluwarsa: string | null; location_id: string | null; carton_id: string | null; qty_dasar: number; berat_gram: number; kurang: number };
type Pick = { order_item_id: string; batch_id: string | null; terima: boolean; supplier_id: string; harga_beli: string; tgl_terima: string; batch_terima: string; belum: boolean; alasan_belum: string; tgl_belum: string; nomor_batch: string; tgl: string; location_id: string | null; carton_id: string | null; qty_dasar: number; berat_text: string; alasan_ganti_batch: string };

/** Berat usulan karton (gram) -> teks kg dengan koma, mis. 10200 -> "10,2". */
const kgTeks = (g: number) => (g / 1000).toString().replace(".", ",");

export function FormPicking({ orderId, baris, usul, batasRp, pemasok }: { orderId: string; baris: BarisPick[]; usul: UsulPick[]; batasRp: number; pemasok: PemasokPilihan[] | null }) {
  const [s, aksi] = useActionState<Status, FormData>(konfirmasiPicking, {});
  const [picks, setPicks] = useState<Pick[]>(() =>
    usul.filter((u) => u.batch_id).map((u) => ({
      order_item_id: u.order_item_id, batch_id: u.batch_id!, terima: false, supplier_id: "", harga_beli: "", tgl_terima: "", batch_terima: "", belum: false, alasan_belum: "", tgl_belum: "", nomor_batch: u.nomor_batch ?? "", tgl: u.tgl_kedaluwarsa ?? "",
      location_id: u.location_id, carton_id: u.carton_id, qty_dasar: u.qty_dasar, berat_text: u.carton_id ? kgTeks(u.berat_gram) : "", alasan_ganti_batch: "",
    })));
  const kurang = (id: string) => usul.find((u) => u.order_item_id === id && !u.batch_id)?.kurang ?? 0;
  const ubah = (idx: number, k: keyof Pick, v: string) => setPicks((a) => a.map((p, j) => (j === idx ? { ...p, [k]: v } : p)));
  const tambahTerima = (b: BarisPick) => setPicks((a) => {
    const sebelumnya = [...a].reverse().find((x) => x.order_item_id === b.id && x.terima);
    return [...a, { order_item_id: b.id, batch_id: null, terima: true, supplier_id: sebelumnya?.supplier_id ?? "", harga_beli: sebelumnya?.harga_beli ?? "", tgl_terima: sebelumnya?.tgl_terima ?? "", batch_terima: sebelumnya?.batch_terima ?? "",
      belum: false, alasan_belum: "", tgl_belum: "", nomor_batch: "", tgl: "", location_id: null, carton_id: null, qty_dasar: 1, berat_text: "", alasan_ganti_batch: "" }];
  });
  const tambahBelum = (b: BarisPick) => setPicks((a) => [...a, {
    order_item_id: b.id, batch_id: null, terima: false, supplier_id: "", harga_beli: "", tgl_terima: "", batch_terima: "", belum: true, alasan_belum: "", tgl_belum: "", nomor_batch: "", tgl: "", location_id: null, carton_id: null,
    qty_dasar: b.tracking === "catch_weight" ? 1 : 1, berat_text: "", alasan_ganti_batch: "",
  }]);
  const e = s.errors ?? {};
  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ order_id: orderId, picks: picks.map((p) => ({ order_item_id: p.order_item_id, batch_id: p.belum || p.terima ? null : p.batch_id, terima: p.terima ? { supplier_id: p.supplier_id, harga_beli: p.harga_beli, tgl_kedaluwarsa: p.tgl_terima, nomor_batch: p.batch_terima } : null, belum_tercatat: p.belum ? { alasan: p.alasan_belum, tgl_kedaluwarsa: p.tgl_belum } : null, location_id: p.location_id, carton_id: p.carton_id, qty_dasar: p.qty_dasar, berat_text: p.berat_text, alasan_ganti_batch: p.alasan_ganti_batch })) })} />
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
                <li key={idx} className={`grid gap-3 rounded-md border p-3 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-end ${p.belum ? "border-warn" : "border-line"}`}>
                  {p.terima
                    ? <p className="text-sm"><Lencana nada="info">Terima dari pemasok</Lencana><br /><span className="text-muted">Dicatat sebagai penerimaan resmi lalu langsung dikirim</span></p>
                    : p.belum
                    ? <p className="text-sm"><Lencana nada="warn">Stok belum tercatat</Lencana><br /><span className="text-muted">Dicatat sebagai saldo awal saat konfirmasi</span></p>
                    : <p className="text-sm"><span className="font-medium">Batch {p.nomor_batch}</span><br /><span className="text-muted">Kedaluwarsa {p.tgl ? formatTanggal(p.tgl) : "-"}</span></p>}
                  {b.tracking === "catch_weight"
                    ? <InputTeks id={`w-${idx}`} inputMode="decimal" label="Berat timbang (kg)" value={p.berat_text} onChange={(ev) => ubah(idx, "berat_text", ev.target.value)} error={e[`picks.${idx}.berat_text`]} />
                    : <InputTeks id={`q-${idx}`} type="number" inputMode="numeric" label="Jumlah (pack)" value={String(p.qty_dasar)} onChange={(ev) => ubah(idx, "qty_dasar", ev.target.value)} error={e[`picks.${idx}.qty_dasar`]} />}
                  {p.terima
                    ? <div className="grid gap-2">
                        <Isian id={`sp-${idx}`} label="Pemasok" error={e[`picks.${idx}.terima.supplier_id`]}>
                          {(a) => (
                            <select {...a} value={p.supplier_id} onChange={(ev) => ubah(idx, "supplier_id", ev.target.value)} className={kelasIsian}>
                              <option value="">Pilih pemasok</option>
                              {(pemasok ?? []).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
                            </select>
                          )}
                        </Isian>
                        <InputTeks id={`hb-${idx}`} type="number" inputMode="numeric" label={b.tracking === "catch_weight" ? "Harga beli (Rp per kg)" : "Harga beli (Rp per pack)"} value={p.harga_beli} onChange={(ev) => ubah(idx, "harga_beli", ev.target.value)} error={e[`picks.${idx}.terima.harga_beli`]} />
                        <InputTeks id={`te-${idx}`} type="date" label="Kedaluwarsa" value={p.tgl_terima} onChange={(ev) => ubah(idx, "tgl_terima", ev.target.value)} error={e[`picks.${idx}.terima.tgl_kedaluwarsa`]} />
                        <InputTeks id={`nb-${idx}`} label="Nomor batch (boleh kosong)" value={p.batch_terima} onChange={(ev) => ubah(idx, "batch_terima", ev.target.value)} error={e[`picks.${idx}.terima.nomor_batch`]} />
                        {e[`picks.${idx}.terima`] && <p role="alert" className="text-xs text-crit">{e[`picks.${idx}.terima`]}</p>}
                      </div>
                    : p.belum
                    ? <div className="grid gap-2">
                        <InputTeks id={`ab-${idx}`} label="Alasan (wajib)" value={p.alasan_belum} onChange={(ev) => ubah(idx, "alasan_belum", ev.target.value)} error={e[`picks.${idx}.belum_tercatat.alasan`]} hint="Contoh: barang ada di rak tetapi belum pernah dicatat" />
                        <InputTeks id={`tb-${idx}`} type="date" label="Perkiraan kedaluwarsa (boleh kosong, bawaan 30 hari)" value={p.tgl_belum} onChange={(ev) => ubah(idx, "tgl_belum", ev.target.value)} error={e[`picks.${idx}.belum_tercatat.tgl_kedaluwarsa`]} />
                      </div>
                    : <InputTeks id={`a-${idx}`} label="Alasan ganti batch (bila tidak FEFO)" value={p.alasan_ganti_batch} onChange={(ev) => ubah(idx, "alasan_ganti_batch", ev.target.value)} />}
                  <Tombol type="button" varian="polos" onClick={() => setPicks((a) => a.filter((_, j) => j !== idx))}>Lepas</Tombol>
                </li>
              ))}
              {!milik.length && <li><Lencana nada="warn">Belum ada barang dipilih</Lencana></li>}
            </ul>
            {pemasok && (
              <div className="mt-3">
                <Tombol type="button" varian="sekunder" onClick={() => tambahTerima(b)}>
                  Terima dari pemasok, langsung kirim{b.tracking === "catch_weight" ? " (satu karton)" : ""}
                </Tombol>
                <p className="mt-1 text-xs text-muted">Untuk barang yang baru datang dari pemasok dan langsung dikirim. Dicatat sebagai penerimaan resmi dengan harga beli, sehingga HPP dan laba tetap benar.</p>
              </div>
            )}
            {b.bolehBelumTercatat && (
              <div className="mt-3">
                <Tombol type="button" varian="sekunder" onClick={() => tambahBelum(b)}>
                  Ambil dari stok belum tercatat{b.tracking === "catch_weight" ? " (satu karton)" : ""}
                </Tombol>
                <p className="mt-1 text-xs text-muted">Pakai hanya bila barang benar-benar ada di gudang tetapi belum tercatat. Alasan wajib, dan tercatat di laporan.</p>
              </div>
            )}
          </Kartu>
        );
      })}
      {batasRp > 0 && picks.some((p) => p.belum) && <Pesan nada="warn">Petugas gudang hanya boleh memakai stok belum tercatat sampai nilai jual {formatRupiah(batasRp)} per picking. Di atas itu, admin atau owner yang mengonfirmasi.</Pesan>}
      <Tombol type="submit" menyimpan disabled={!picks.length}>Konfirmasi picking dan buat surat jalan</Tombol>
    </form>
  );
}

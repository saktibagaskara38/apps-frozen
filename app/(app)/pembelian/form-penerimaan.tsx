"use client";

import { useActionState, useState } from "react";
import { CircleCheck, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { formatTanggal } from "@/lib/format";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { bacaBeratKg, bagiBeratTotal } from "@/lib/format/berat";
import { kedaluwarsaOtomatis, nomorBatchOtomatis } from "@/lib/pembelian/restok";
import { buatPenerimaan } from "./aksi";

type Produk = { id: string; nama: string; sku: string; tracking: "fixed" | "catch_weight"; merek: Array<{ id: string; nama: string }> };
type Lokasi = { id: string; label: string };
type Baris = {
  po_item_id: string; product_id: string; brand_id: string; nomor_batch: string; tgl_produksi: string; tgl_kedaluwarsa: string; suhu_terima_c: string;
  kondisi_kemasan: "baik" | "rusak"; location_id: string; qty_diterima_dasar: string; qty_ditolak_dasar: string; berat_text: string; berat_mode: "satuan" | "total"; berat_total_text: string; harga: string; catatan: string;
};
export type BawaanProduk = { umur: number | null; lokasi: string | null; harga: number | null };
export type DariPO = { po_id: string; supplier_id: string; items: Array<{ po_item_id: string; product_id: string; brand_id: string; sisa: number; harga: number | null }> };

export function FormPenerimaan({ pemasok, produk, lokasi, suhuMaks, bolehHarga, hariIni, dariPO, bawaan = {} }: {
  pemasok: Array<{ id: string; nama: string }>; produk: Produk[]; lokasi: Lokasi[]; suhuMaks: number; bolehHarga: boolean; hariIni: string; dariPO?: DariPO; bawaan?: Record<string, BawaanProduk>;
}) {
  const [s, aksi] = useActionState<Status, FormData>(buatPenerimaan, {});
  const kosong = (): Baris => ({ po_item_id: "", product_id: "", brand_id: "", nomor_batch: "", tgl_produksi: "", tgl_kedaluwarsa: "", suhu_terima_c: "", kondisi_kemasan: "baik", location_id: lokasi[0]?.id ?? "", qty_diterima_dasar: "", qty_ditolak_dasar: "0", berat_text: "", berat_mode: "satuan", berat_total_text: "", harga: "", catatan: "" });
  /** Isi otomatis dari data produk: kedaluwarsa = tanggal terima + umur simpan, batch = SKU-YYMMDD, lokasi dan harga terakhir. */
  const isiOtomatis = (b: Baris, productId: string, tglTerima: string, suhu: string): Baris => {
    const pr = produk.find((p) => p.id === productId);
    const d = bawaan[productId];
    return {
      ...b, product_id: productId, suhu_terima_c: suhu,
      brand_id: pr?.merek.some((m) => m.id === b.brand_id) ? b.brand_id : pr?.merek.length === 1 ? pr.merek[0]!.id : "",
      nomor_batch: pr ? nomorBatchOtomatis(pr.sku, tglTerima) : "",
      tgl_kedaluwarsa: kedaluwarsaOtomatis(tglTerima, d?.umur),
      location_id: d?.lokasi ?? b.location_id,
      harga: b.harga || (d?.harga != null ? String(d.harga) : ""),
    };
  };
  const [suhuSemua, setSuhuSemua] = useState("");
  const [supplier, setSupplier] = useState(dariPO?.supplier_id ?? "");
  const [tgl, setTgl] = useState(hariIni);
  const [noSj, setNoSj] = useState("");
  const [catatan, setCatatan] = useState("");
  const [ongkos, setOngkos] = useState("");
  const [items, setItems] = useState<Baris[]>(() =>
    dariPO?.items.length
      ? dariPO.items.map((i) => isiOtomatis({ ...kosong(), po_item_id: i.po_item_id, brand_id: i.brand_id, qty_diterima_dasar: String(i.sisa), harga: i.harga != null ? String(i.harga) : "" }, i.product_id, hariIni, ""))
      : [kosong()]);
  const e = s.errors ?? {};
  // Baris dari PO yang lengkap ditampilkan ringkas; "Ubah" membuka semua isian. Berat variabel selalu terbuka (perlu timbang).
  const [terbuka, setTerbuka] = useState<Record<number, boolean>>({});
  const ubah = (i: number, k: keyof Baris, v: string) => setItems((a) => a.map((b, j) => {
    if (j !== i) return b;
    return k === "product_id" ? isiOtomatis({ ...b, product_id: v }, v, tgl, suhuSemua) : { ...b, [k]: v };
  }));
  const ubahSuhuSemua = (v: string) => { setSuhuSemua(v); setItems((a) => a.map((b) => ({ ...b, suhu_terima_c: v }))); };
  const ubahTgl = (v: string) => {
    setTgl(v);
    setItems((a) => a.map((b) => (b.product_id ? { ...b, nomor_batch: nomorBatchOtomatis(produk.find((p) => p.id === b.product_id)?.sku ?? "", v), tgl_kedaluwarsa: kedaluwarsaOtomatis(v, bawaan[b.product_id]?.umur) || b.tgl_kedaluwarsa } : b)));
  };

  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ po_id: dariPO?.po_id ?? "", supplier_id: supplier, tgl, no_surat_jalan_pemasok: noSj, catatan, ongkos, items })} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <Kartu className="p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Isian id="supplier" label="Pemasok" error={e.supplier_id}>
            {(a) => (
              <select {...a} value={supplier} disabled={Boolean(dariPO)} onChange={(ev) => setSupplier(ev.target.value)} className={kelasIsian}>
                <option value="">Pilih pemasok</option>
                {pemasok.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
              </select>
            )}
          </Isian>
          <InputTeks id="tgl" type="date" label="Tanggal terima" value={tgl} onChange={(ev) => ubahTgl(ev.target.value)} error={e.tgl} />
          <InputTeks id="nosj" label="No. surat jalan pemasok" value={noSj} onChange={(ev) => setNoSj(ev.target.value)} error={e.no_surat_jalan_pemasok} />
          <InputTeks id="suhu-semua" inputMode="decimal" label="Suhu saat terima (°C), semua barang" value={suhuSemua} onChange={(ev) => ubahSuhuSemua(ev.target.value)} hint={`Isi sekali; berlaku untuk semua barang. Batas ${suhuMaks} °C.`} />
          {bolehHarga && <InputTeks id="ongkos" type="number" inputMode="numeric" label="Ongkos angkut (Rp)" value={ongkos} onChange={(ev) => setOngkos(ev.target.value)} error={e.ongkos} hint="Dibagi ke harga pokok barang." />}
          <div className="sm:col-span-2"><InputTeks id="catatan" label="Catatan" value={catatan} onChange={(ev) => setCatatan(ev.target.value)} error={e.catatan} /></div>
        </div>
      </Kartu>

      {e.items && <Pesan nada="crit">{e.items}</Pesan>}
      <ul className="space-y-4">
        {items.map((b, i) => {
          const pr = produk.find((p) => p.id === b.product_id);
          const kw = pr?.tracking === "catch_weight";
          const merekB = pr?.merek.find((m) => m.id === b.brand_id)?.nama ?? "";
          const dit = Number(b.qty_diterima_dasar) || 0;
          const tol = Number(b.qty_ditolak_dasar) || 0;
          const terima = Math.max(0, dit - tol);
          const berat = kw ? (b.berat_mode === "total" ? bagiBeratTotal(b.berat_total_text, terima) : bacaBeratKg(b.berat_text)) : null;
          const suhu = b.suhu_terima_c === "" ? null : Number(b.suhu_terima_c.replace(",", "."));
          const suhuTinggi = suhu !== null && !Number.isNaN(suhu) && suhu > suhuMaks;
          const k = (f: string) => e[`items.${i}.${f}`];
          const adaGalat = Object.keys(e).some((x) => x.startsWith(`items.${i}.`));
          const ringkas = Boolean(dariPO) && Boolean(b.po_item_id) && !kw && !terbuka[i] && !adaGalat && b.nomor_batch !== "" && b.tgl_kedaluwarsa !== "" && b.location_id !== "";
          if (ringkas) {
            const lok = lokasi.find((l) => l.id === b.location_id)?.label ?? "";
            return (
              <li key={i}>
                <Kartu className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4">
                  <CircleCheck size={18} aria-hidden className="shrink-0 text-ok" />
                  <span className="min-w-0 flex-1 basis-52">
                    <span className="block font-medium">{pr?.nama}{merekB && <span className="font-normal text-muted"> · {merekB}</span>}</span>
                    <span className="block text-xs text-muted">Batch {b.nomor_batch} · exp {formatTanggal(b.tgl_kedaluwarsa)} · {lok}</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{b.qty_diterima_dasar} pack</span>
                  <Tombol type="button" varian="sekunder" onClick={() => setTerbuka((t) => ({ ...t, [i]: true }))}><Pencil size={14} aria-hidden /> Ubah</Tombol>
                </Kartu>
              </li>
            );
          }
          return (
            <li key={i}>
              <Kartu className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold">Barang {i + 1}</h2>
                  <Tombol type="button" varian="polos" aria-label={`Hapus barang ${i + 1}`} disabled={items.length === 1 || Boolean(b.po_item_id)} onClick={() => setItems((a) => a.filter((_, j) => j !== i))}><Trash2 size={18} aria-hidden /></Tombol>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Isian id={`p-${i}`} label="Produk" error={k("product_id")} className="sm:col-span-2">
                    {(a) => (
                      <select {...a} value={b.product_id} disabled={Boolean(b.po_item_id)} onChange={(ev) => ubah(i, "product_id", ev.target.value)} className={kelasIsian}>
                        <option value="">Pilih produk</option>
                        {produk.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
                      </select>
                    )}
                  </Isian>
                  <Isian id={`m-${i}`} label="Merek" error={k("brand_id")}>
                    {(a) => (
                      <select {...a} value={b.brand_id} disabled={!pr || Boolean(b.po_item_id)} onChange={(ev) => ubah(i, "brand_id", ev.target.value)} className={kelasIsian}>
                        <option value="">{pr ? "Pilih merek" : "Pilih produk dulu"}</option>
                        {(pr?.merek ?? []).map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
                      </select>
                    )}
                  </Isian>
                  <InputTeks id={`b-${i}`} label="Nomor batch" value={b.nomor_batch} onChange={(ev) => ubah(i, "nomor_batch", ev.target.value)} error={k("nomor_batch")} />
                  <InputTeks id={`pr-${i}`} type="date" label="Tanggal produksi" value={b.tgl_produksi} onChange={(ev) => ubah(i, "tgl_produksi", ev.target.value)} error={k("tgl_produksi")} />
                  <InputTeks id={`ed-${i}`} type="date" label="Tanggal kedaluwarsa" value={b.tgl_kedaluwarsa} onChange={(ev) => ubah(i, "tgl_kedaluwarsa", ev.target.value)} error={k("tgl_kedaluwarsa")} />
                  <InputTeks id={`s-${i}`} inputMode="decimal" label="Suhu saat terima (°C)" value={b.suhu_terima_c} onChange={(ev) => ubah(i, "suhu_terima_c", ev.target.value)} error={k("suhu_terima_c")} hint={`Batas ${suhuMaks} °C`} />
                  <Isian id={`k-${i}`} label="Kondisi kemasan" error={k("kondisi_kemasan")}>
                    {(a) => <select {...a} value={b.kondisi_kemasan} onChange={(ev) => ubah(i, "kondisi_kemasan", ev.target.value)} className={kelasIsian}><option value="baik">Baik</option><option value="rusak">Rusak</option></select>}
                  </Isian>
                  <Isian id={`l-${i}`} label="Lokasi simpan" error={k("location_id")}>
                    {(a) => <select {...a} value={b.location_id} onChange={(ev) => ubah(i, "location_id", ev.target.value)} className={kelasIsian}>{lokasi.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>}
                  </Isian>
                  <InputTeks id={`q-${i}`} type="number" inputMode="numeric" label={kw ? "Karton datang" : "Pack datang"} value={b.qty_diterima_dasar} onChange={(ev) => ubah(i, "qty_diterima_dasar", ev.target.value)} error={k("qty_diterima_dasar")} />
                  <InputTeks id={`t-${i}`} type="number" inputMode="numeric" label={kw ? "Karton ditolak" : "Pack ditolak"} value={b.qty_ditolak_dasar} onChange={(ev) => ubah(i, "qty_ditolak_dasar", ev.target.value)} error={k("qty_ditolak_dasar")} hint="Barang rusak atau tidak sesuai yang dikembalikan." />
                  {bolehHarga && <InputTeks id={`h-${i}`} type="number" inputMode="numeric" label={kw ? "Harga beli / kg" : "Harga beli / pack"} value={b.harga} onChange={(ev) => ubah(i, "harga", ev.target.value)} error={k("harga")} hint={b.po_item_id ? "Terisi dari PO bila ada." : "Wajib sebelum konfirmasi."} />}
                </div>
                {kw && (
                  <div role="group" aria-label="Cara mengisi berat" className="flex flex-wrap gap-2">
                    <Tombol type="button" varian={b.berat_mode === "satuan" ? "utama" : "sekunder"} aria-pressed={b.berat_mode === "satuan"} onClick={() => ubah(i, "berat_mode", "satuan")}>Timbang satu-satu</Tombol>
                    <Tombol type="button" varian={b.berat_mode === "total" ? "utama" : "sekunder"} aria-pressed={b.berat_mode === "total"} onClick={() => ubah(i, "berat_mode", "total")}>Berat total saja</Tombol>
                  </div>
                )}
                {kw && b.berat_mode === "total" && (
                  <InputTeks id={`wt-${i}`} inputMode="decimal" label={`Berat total ${terima} karton (kg)`} value={b.berat_total_text} onChange={(ev) => ubah(i, "berat_total_text", ev.target.value)} error={k("berat_total_text")}
                    hint="Satu angka dari nota atau timbangan besar. Berat tiap karton dihitung rata-rata dan ditandai sebagai perkiraan." />
                )}
                {kw && b.berat_mode === "satuan" && (
                  <Isian id={`w-${i}`} label={`Berat tiap karton diterima (kg), ${terima} karton`} error={k("berat_text")}
                    hint="Satu angka per baris, atau tempel daftar dipisah spasi. Contoh: 10,2">
                    {(a) => <textarea {...a} rows={4} value={b.berat_text} onChange={(ev) => ubah(i, "berat_text", ev.target.value)} className={`${kelasIsian} py-2 font-mono`} />}
                  </Isian>
                )}
                {kw && berat && !berat.galat && (
                  <p role="status" className={`text-sm tabular-nums ${berat.gram.length === terima ? "text-ok" : "text-warn"}`}>
                    {b.berat_mode === "total" && "Rata-rata "}{b.berat_mode === "total" && berat.gram.length > 0 && `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(berat.gram[0]! / 1000)} kg per karton · `}
                    {berat.gram.length} dari {terima} karton · total {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(berat.gram.reduce((a, g) => a + g, 0) / 1000)} kg
                  </p>
                )}
                {kw && berat?.galat && <p role="alert" className="text-sm font-medium text-crit">{berat.galat}</p>}
                {(suhuTinggi || b.kondisi_kemasan === "rusak") && (
                  <p role="status" className="flex items-start gap-2 rounded-md border-l-4 border-warn bg-bg px-3 py-2 text-sm">
                    <TriangleAlert size={18} aria-hidden className="mt-0.5 shrink-0 text-warn" />
                    <span>{suhuTinggi && `Suhu ${suhu} °C di atas batas ${suhuMaks} °C. `}{b.kondisi_kemasan === "rusak" && "Kemasan rusak. "}Barang tetap bisa diterima dan diberi tanda; isi jumlah ditolak bila sebagian dikembalikan.</span>
                  </p>
                )}
                <InputTeks id={`c-${i}`} label="Catatan barang" value={b.catatan} onChange={(ev) => ubah(i, "catatan", ev.target.value)} error={k("catatan")} />
              </Kartu>
            </li>
          );
        })}
      </ul>
      {!dariPO && <Tombol type="button" varian="sekunder" onClick={() => setItems((a) => [...a, kosong()])}><Plus size={16} aria-hidden /> Tambah barang</Tombol>}
      <div className="flex flex-wrap gap-2">
        <Tombol type="submit" name="langsung" value="1" menyimpan>Simpan dan konfirmasi</Tombol>
        <Tombol type="submit" varian="sekunder" menyimpan>Simpan sebagai draft</Tombol>
      </div>
      <p className="text-xs text-muted">Simpan dan konfirmasi langsung menambah stok. Konfirmasi hanya berhasil bila semua harga beli sudah terisi; bila belum, draft tersimpan dan bisa dilengkapi.</p>
    </form>
  );
}

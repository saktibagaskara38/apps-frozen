"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatRupiah } from "@/lib/format";
import { buatOrder, infoPelanggan, type InfoPelanggan } from "./aksi";

type Merek = { id: string; nama: string; stok: number };
type Produk = { id: string; nama: string; sku: string; tracking: "fixed" | "catch_weight"; pricing_unit: "pack" | "karton" | "kg"; merek: Merek[] };
type Baris = { product_id: string; brand_id: string; qty: string; berat_kg_text: string };

export function FormOrder({ pelanggan, produk, hariIni }: { pelanggan: Array<{ id: string; nama: string }>; produk: Produk[]; hariIni: string }) {
  const [s, aksi] = useActionState<Status, FormData>(buatOrder, {});
  const [cust, setCust] = useState("");
  const [tgl, setTgl] = useState(hariIni);
  const [catatan, setCatatan] = useState("");
  const [items, setItems] = useState<Baris[]>([{ product_id: "", brand_id: "", qty: "", berat_kg_text: "" }]);
  const [info, setInfo] = useState<InfoPelanggan | null>(null);
  const [memuat, mulai] = useTransition();
  const e = s.errors ?? {};
  const ubah = (i: number, k: keyof Baris, v: string) => setItems((a) => a.map((b, j) => {
    if (j !== i) return b;
    if (k !== "product_id") return { ...b, [k]: v };
    // Ganti produk: merek dipilih otomatis bila hanya satu, kalau tidak pilih ulang.
    const m = produk.find((p) => p.id === v)?.merek ?? [];
    return { ...b, product_id: v, brand_id: m.length === 1 ? m[0]!.id : "" };
  }));

  useEffect(() => {
    if (!cust) return;
    let batal = false;
    mulai(async () => { const r = await infoPelanggan(cust); if (!batal) setInfo(r); });
    return () => { batal = true; };
  }, [cust]);

  const hargaDari = (b: Baris) => (info && b.product_id ? info.harga[b.product_id] ?? null : null);
  const taksir = (b: Baris, pr?: Produk): number | null => {
    const h = hargaDari(b); const q = Number(b.qty);
    if (!pr || h == null || !q) return null;
    if (pr.pricing_unit === "kg") { const kg = parseFloat(b.berat_kg_text.replace(",", ".")); return Number.isFinite(kg) ? Math.round(kg * h) : null; }
    return q * h;
  };
  const total = items.reduce((a, b) => a + (taksir(b, produk.find((p) => p.id === b.product_id)) ?? 0), 0);
  const lewatLimit = info && info.limit > 0 && info.piutang + total > info.limit;

  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ customer_id: cust, tgl, catatan, items })} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <Kartu className="p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Isian id="cust" label="Pelanggan" error={e.customer_id}>
            {(a) => (
              <select {...a} value={cust} onChange={(ev) => { setCust(ev.target.value); setInfo(null); }} className={kelasIsian}>
                <option value="">Pilih pelanggan</option>
                {pelanggan.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
              </select>
            )}
          </Isian>
          <InputTeks id="tgl" type="date" label="Tanggal order" value={tgl} onChange={(ev) => setTgl(ev.target.value)} error={e.tgl} />
          <div className="sm:col-span-2"><InputTeks id="catatan" label="Catatan" value={catatan} onChange={(ev) => setCatatan(ev.target.value)} error={e.catatan} /></div>
        </div>
        {cust && memuat && <p className="mt-3 text-sm text-muted" role="status">Memuat harga dan piutang pelanggan…</p>}
        {info && (
          <p className="mt-3 text-sm text-muted">
            Piutang berjalan <span className="font-medium text-ink tabular-nums">{formatRupiah(info.piutang)}</span>
            {info.limit > 0 ? <> dari limit <span className="tabular-nums">{formatRupiah(info.limit)}</span></> : <> (tanpa limit)</>} · tempo {info.tempo} hari
          </p>
        )}
      </Kartu>
      <Kartu className="p-4">
        <h2 className="mb-1 text-lg font-semibold">Barang</h2>
        <p className="mb-3 text-sm text-muted">Harga diambil otomatis dari daftar harga pelanggan dan dikunci saat order dikirim.</p>
        {e.items && <div className="mb-3"><Pesan nada="crit">{e.items}</Pesan></div>}
        <ul className="space-y-4">
          {items.map((b, i) => {
            const pr = produk.find((p) => p.id === b.product_id);
            const h = hargaDari(b);
            const sub = taksir(b, pr);
            return (
              <li key={i} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_12rem_8rem_9rem_auto] sm:items-end">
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
                      {(pr?.merek ?? []).map((m) => <option key={m.id} value={m.id}>{m.nama} · stok {m.stok}</option>)}
                    </select>
                  )}
                </Isian>
                <InputTeks id={`q-${i}`} type="number" inputMode="numeric" label={pr?.tracking === "catch_weight" ? "Jumlah (karton)" : "Jumlah (pack)"} value={b.qty} onChange={(ev) => ubah(i, "qty", ev.target.value)} error={e[`items.${i}.qty`]} />
                {pr?.tracking === "catch_weight" ? (
                  <InputTeks id={`w-${i}`} inputMode="decimal" label="Perkiraan berat (kg)" value={b.berat_kg_text} onChange={(ev) => ubah(i, "berat_kg_text", ev.target.value)} error={e[`items.${i}.berat_kg_text`]} hint={pr.pricing_unit === "kg" ? "Wajib untuk hitung nilai" : "Boleh kosong"} />
                ) : <div className="hidden sm:block" />}
                <Tombol type="button" varian="polos" aria-label={`Hapus baris ${i + 1}`} disabled={items.length === 1} onClick={() => setItems((x) => x.filter((_, j) => j !== i))}><Trash2 size={18} aria-hidden /></Tombol>
                {pr && cust && (
                  <p className="text-sm sm:col-span-5">
                    {h == null ? <span className="text-crit">Belum ada harga untuk pelanggan ini</span> : <>Harga {formatRupiah(h)} / {pr.pricing_unit}{sub != null && <> · perkiraan <span className="font-medium tabular-nums">{formatRupiah(sub)}</span></>}</>}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <Tombol type="button" varian="sekunder" className="mt-3" onClick={() => setItems((a) => [...a, { product_id: "", brand_id: "", qty: "", berat_kg_text: "" }])}><Plus size={16} aria-hidden /> Tambah barang</Tombol>
      </Kartu>
      {lewatLimit && <Pesan nada="warn">Order ini melewati limit kredit pelanggan. Tetap bisa dikirim, tetapi menunggu persetujuan admin atau owner.</Pesan>}
      {info && info.terlambatMaks > 0 && <Pesan nada="warn">Pelanggan punya faktur terlambat {info.terlambatMaks} hari.</Pesan>}
      <div className="flex flex-wrap items-center gap-4">
        <Tombol type="submit" menyimpan>Kirim order</Tombol>
        {total > 0 && <span className="text-sm text-muted">Perkiraan total <span className="font-semibold text-ink tabular-nums">{formatRupiah(total)}</span></span>}
      </div>
    </form>
  );
}

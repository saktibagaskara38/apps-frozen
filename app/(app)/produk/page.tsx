import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { KeadaanKosong, Lencana, Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Produk" };
const SATUAN = { pack: "pack", karton: "karton", kg: "kg" } as const;

const namaMerek = (a: Array<{ brands: { nama: string } | null }>) => a.map((b) => b.brands?.nama).filter(Boolean).sort().join(", ");

export default async function DaftarProduk({ searchParams }: { searchParams: Promise<{ q?: string; kat?: string; merek?: string; s?: string; tersimpan?: string }> }) {
  const { q = "", kat = "", merek = "", s = "aktif", tersimpan } = await searchParams;
  const sesi = await ambilSesi();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const lihatBiaya = admin || sesi.peran === "keuangan";
  const supabase = await createClient();
  const { data: kategori } = await supabase.from("categories").select("id, nama").order("nama");
  const { data: daftarMerek } = await supabase.from("brands").select("id, nama").order("nama");
  let kueri = supabase.from("products").select("id, sku, nama, tracking, pricing_unit, aktif, category_id, categories(nama), product_costs(hpp_per_unit), product_brands(brand_id, brands(nama))").order("nama").limit(500);
  if (q) { const t = q.replace(/[%,()]/g, " ").trim(); if (t) kueri = kueri.or(`nama.ilike.%${t}%,sku.ilike.%${t}%`); }
  if (merek) {
    const { data: pb } = await supabase.from("product_brands").select("product_id").eq("brand_id", merek).limit(5000);
    kueri = kueri.in("id", (pb ?? []).map((x) => x.product_id));
  }
  if (kat) kueri = kueri.eq("category_id", kat);
  if (s === "aktif") kueri = kueri.eq("aktif", true); else if (s === "nonaktif") kueri = kueri.eq("aktif", false);
  const { data: produk } = await kueri;
  const kelasKontrol = "min-h-11 rounded-md border border-line bg-surface px-3 text-sm";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <h1 className="sr-only">Produk</h1>
        {admin && (
          <div className="flex flex-wrap gap-2">
            <Link href="/produk/kategori" className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-medium">Kategori</Link>
            <Link href="/produk/merek" className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-medium">Merek</Link>
            <Link href="/produk/impor" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium"><Upload size={16} aria-hidden /> Impor CSV</Link>
            <Link href="/produk/baru" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-ink"><Plus size={16} aria-hidden /> Produk baru</Link>
          </div>
        )}
      </div>
      {tersimpan && <Pesan nada="ok">Produk tersimpan.</Pesan>}
      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Cari nama atau SKU" aria-label="Cari produk" className={`${kelasKontrol} min-w-0 flex-1 basis-48`} />
        <select name="kat" defaultValue={kat} aria-label="Kategori" className={kelasKontrol}>
          <option value="">Semua kategori</option>
          {(kategori ?? []).map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
        </select>
        <select name="merek" defaultValue={merek} aria-label="Merek" className={kelasKontrol}>
          <option value="">Semua merek</option>
          {(daftarMerek ?? []).map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
        </select>
        <select name="s" defaultValue={s} aria-label="Status" className={kelasKontrol}>
          <option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option><option value="semua">Semua</option>
        </select>
        <button className={`${kelasKontrol} font-medium`}>Terapkan</button>
      </form>
      {!produk?.length ? (
        <KeadaanKosong judul="Belum ada produk" petunjuk={admin ? "Tambah produk satu per satu atau impor dari berkas CSV." : "Belum ada produk yang cocok."} />
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {produk.map((p) => (
            <li key={p.id}>
              <Link href={`/produk/${p.id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block break-words font-medium">{p.nama}</span>
                  <span className="block text-xs text-muted">{p.sku} · {p.categories?.nama ?? "Tanpa kategori"} · {namaMerek(p.product_brands) || "Tanpa merek"}</span>
                </span>
                <span className="text-sm text-muted">{p.tracking === "catch_weight" ? "Berat variabel" : "Berat tetap"} · per {SATUAN[p.pricing_unit]}</span>
                {lihatBiaya && p.product_costs && <span className="text-sm tabular-nums">HPP {formatRupiah(p.product_costs.hpp_per_unit)}</span>}
                {!p.aktif && <Lencana nada="warn">Nonaktif</Lencana>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

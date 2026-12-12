import Link from "next/link";
import { KeadaanKosong, Lencana } from "@/components/ui/kartu";
import { teksStok } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Stok" };

export default async function Stok({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const { q = "", f = "" } = await searchParams;
  const supabase = await createClient();
  let kueri = supabase.from("v_stock_product").select("*").eq("aktif", true).order("produk").limit(500);
  const t = q.replace(/[%,()]/g, " ").trim();
  if (t) kueri = kueri.or(`produk.ilike.%${t}%,sku.ilike.%${t}%`);
  const { data } = await kueri;
  const { data: perMerek } = await supabase.from("v_stock_brand").select("product_id, merek, saldo_dasar, saldo_berat_gram").order("merek");
  const merekProduk = new Map<string, Array<{ merek: string; dasar: number; berat: number }>>();
  for (const m of perMerek ?? []) {
    if (!m.product_id) continue;
    const a = merekProduk.get(m.product_id) ?? [];
    a.push({ merek: m.merek ?? "", dasar: Number(m.saldo_dasar ?? 0), berat: Number(m.saldo_berat_gram ?? 0) });
    merekProduk.set(m.product_id, a);
  }
  const baris = (data ?? []).filter((r) => {
    if (f === "minimum") return r.di_bawah_minimum;
    if (f === "umur") return (r.batch_kuning ?? 0) > 0 || (r.batch_merah ?? 0) > 0;
    if (f === "ada") return (r.saldo_dasar ?? 0) > 0;
    return true;
  });
  const kelas = "min-h-11 rounded-md border border-line bg-surface px-3 text-sm";
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Stok</h1>
      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Cari nama atau SKU" aria-label="Cari produk" className={`${kelas} min-w-0 flex-1 basis-48`} />
        <select name="f" defaultValue={f} aria-label="Saring" className={kelas}>
          <option value="">Semua produk</option><option value="ada">Ada stok</option><option value="minimum">Di bawah minimum</option><option value="umur">Perlu segera dijual</option>
        </select>
        <button className={`${kelas} font-medium`}>Terapkan</button>
      </form>
      {!baris.length ? <KeadaanKosong judul="Belum ada stok" petunjuk="Stok muncul setelah penerimaan barang dikonfirmasi." aksi={<Link href="/pembelian/penerimaan/baru" className="font-medium text-accent underline">Terima barang</Link>} /> : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {baris.map((r) => (
            <li key={r.product_id}>
              <Link href={`/stok/${r.product_id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-48"><span className="block break-words font-medium">{r.produk}</span><span className="text-xs text-muted">{r.sku}</span>
                  {(merekProduk.get(r.product_id ?? "") ?? []).length > 0 && (
                    <span className="mt-0.5 block text-xs text-muted">{(merekProduk.get(r.product_id ?? "") ?? []).map((m) => `${m.merek}: ${teksStok(r.tracking ?? "fixed", m.dasar, m.berat)}`).join(" · ")}</span>
                  )}</span>
                <span className="text-sm tabular-nums">{teksStok(r.tracking ?? "fixed", r.saldo_dasar ?? 0, r.saldo_berat_gram ?? 0)}</span>
                {(r.batch_merah ?? 0) > 0 && <Lencana nada="crit">{r.batch_merah} batch hampir kedaluwarsa</Lencana>}
                {(r.batch_kuning ?? 0) > 0 && <Lencana nada="warn">{r.batch_kuning} batch segera jual</Lencana>}
                {r.di_bawah_minimum && <Lencana nada="warn">Di bawah minimum</Lencana>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

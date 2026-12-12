import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatTanggal } from "@/lib/format";
import { LEVEL_UMUR, teksStok } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";
import { AksiBaris } from "../aksi-baris";

export const metadata = { title: "Rincian stok" };
const JENIS: Record<string, string> = { terima: "Terima", jual: "Jual", retur_jual: "Retur jual", retur_beli: "Retur beli", pindah: "Pindah", penyesuaian: "Penyesuaian", buang: "Buang" };

export default async function RincianStok({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  const bolehAksi = ["owner", "admin", "gudang"].includes(sesi.peran);
  const supabase = await createClient();
  const { data: p } = await supabase.from("products").select("id, nama, sku, tracking, min_stock").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: saldo }, { data: lokasi }, { data: karton }, { data: mutasi }, { data: perMerek }] = await Promise.all([
    supabase.from("v_stock_balance").select("*").eq("product_id", id).order("tgl_kedaluwarsa"),
    supabase.from("locations").select("id, kode, nama").eq("aktif", true).order("kode"),
    supabase.from("batch_cartons").select("id, batch_id, location_id, berat_gram, batches!inner(product_id)").eq("batches.product_id", id).eq("status", "tersedia").order("berat_gram"),
    supabase.from("stock_movements").select("id, jenis, qty_dasar, berat_gram, catatan, created_at, batch_id, batches!inner(nomor_batch, product_id), locations(kode)").eq("batches.product_id", id).order("created_at", { ascending: false }).limit(40),
    supabase.from("v_stock_brand").select("brand_id, merek, saldo_dasar, saldo_berat_gram, saldo_dapat_dijual, berat_dapat_dijual_gram").eq("product_id", id).order("merek"),
  ]);
  const kw = p.tracking === "catch_weight";
  const total = (saldo ?? []).reduce((a, r) => a + (r.saldo_dasar ?? 0), 0);
  const totalBerat = (saldo ?? []).reduce((a, r) => a + (r.saldo_berat_gram ?? 0), 0);
  const labelLokasi = new Map((lokasi ?? []).map((l) => [l.id, `${l.kode} ${l.nama}`]));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div><h1 className="text-2xl font-semibold">{p.nama}</h1><p className="text-sm text-muted">{p.sku} · total {teksStok(p.tracking, total, totalBerat)}{p.min_stock > 0 && ` · minimum ${p.min_stock}`}</p></div>
        <Link href="/stok" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua stok</Link>
      </div>
      {!!perMerek?.length && (
        <section className="space-y-2" aria-labelledby="per-merek">
          <h2 id="per-merek" className="text-lg font-semibold">Per merek</h2>
          <Kartu>
            <ul className="divide-y divide-line">
              {perMerek.map((m) => (
                <li key={m.brand_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4">
                  <span className="min-w-0 flex-1 basis-40 font-medium">{m.merek}</span>
                  <span className="text-sm tabular-nums">{teksStok(p.tracking, Number(m.saldo_dasar ?? 0), Number(m.saldo_berat_gram ?? 0))}</span>
                  <span className="text-xs text-muted">dapat dijual {teksStok(p.tracking, Number(m.saldo_dapat_dijual ?? 0), Number(m.berat_dapat_dijual_gram ?? 0))}</span>
                </li>
              ))}
            </ul>
          </Kartu>
        </section>
      )}
      <section className="space-y-2" aria-labelledby="per-batch">
        <h2 id="per-batch" className="text-lg font-semibold">Per batch dan lokasi</h2>
        {!saldo?.length ? <p className="text-sm text-muted">Tidak ada stok untuk produk ini.</p> : (
          <Kartu>
            <ul className="divide-y divide-line">
              {saldo.map((r) => {
                const lv = LEVEL_UMUR[r.level_umur ?? "aman"];
                const lokasiLain = (lokasi ?? []).filter((l) => l.id !== r.location_id).map((l) => ({ id: l.id, label: `${l.kode} ${l.nama}` }));
                const kartonRow = (karton ?? []).filter((k) => k.batch_id === r.batch_id && k.location_id === r.location_id).map((k) => ({ id: k.id, berat_gram: k.berat_gram }));
                return (
                  <li key={`${r.batch_id}-${r.location_id}`} className="p-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">Batch {r.nomor_batch} · {r.merek}</span><span className="text-xs text-muted">Exp {formatTanggal(r.tgl_kedaluwarsa ?? "")} · sisa {r.sisa_hari} hari · {labelLokasi.get(r.location_id ?? "") ?? r.lokasi}</span></span>
                      <span className="text-sm tabular-nums">{teksStok(p.tracking, r.saldo_dasar ?? 0, r.saldo_berat_gram ?? 0)}</span>
                      {lv && <Lencana nada={lv.nada}>{lv.label}</Lencana>}
                      {!r.dapat_dijual && <Lencana nada="warn">Tidak bisa dijual</Lencana>}
                    </div>
                    {bolehAksi && (
                      <details className="mt-2">
                        <summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-accent">Hitung fisik, buang, atau pindah</summary>
                        <AksiBaris batchId={r.batch_id ?? ""} locationId={r.location_id ?? ""} saldo={r.saldo_dasar ?? 0} catchWeight={kw} kartons={kartonRow} lokasiLain={lokasiLain} />
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </Kartu>
        )}
      </section>
      <section className="space-y-2" aria-labelledby="riwayat">
        <h2 id="riwayat" className="text-lg font-semibold">Riwayat mutasi (40 terakhir)</h2>
        {!mutasi?.length ? <p className="text-sm text-muted">Belum ada mutasi.</p> : (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full text-sm">
              <caption className="sr-only">Riwayat mutasi stok</caption>
              <thead className="border-b border-line text-left text-muted"><tr><th scope="col" className="px-3 py-2">Waktu</th><th scope="col" className="px-3 py-2">Jenis</th><th scope="col" className="px-3 py-2">Batch</th><th scope="col" className="px-3 py-2">Lokasi</th><th scope="col" className="px-3 py-2 text-right">Jumlah</th><th scope="col" className="px-3 py-2">Catatan</th></tr></thead>
              <tbody className="divide-y divide-line">
                {mutasi.map((m) => (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap px-3 py-2">{formatTanggal(m.created_at)}</td><td className="px-3 py-2">{JENIS[m.jenis] ?? m.jenis}</td>
                    <td className="px-3 py-2">{m.batches?.nomor_batch}</td><td className="px-3 py-2">{m.locations?.kode}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{m.qty_dasar > 0 ? "+" : ""}{m.qty_dasar}{kw && m.berat_gram !== 0 && ` (${m.berat_gram > 0 ? "+" : ""}${(m.berat_gram / 1000).toFixed(2)} kg)`}</td>
                    <td className="max-w-56 break-words px-3 py-2 text-muted">{m.catatan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

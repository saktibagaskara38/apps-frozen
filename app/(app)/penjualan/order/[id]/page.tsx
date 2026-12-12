import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatBerat, formatRupiah, formatTanggal } from "@/lib/format";
import { STATUS_ORDER } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";
import { FormBatalOrder, FormBatalSJ, TombolFaktur, TombolSetujui } from "../../aksi-dokumen";

export const metadata = { title: "Order penjualan" };

export default async function DetailOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const supabase = await createClient();
  const { data: o } = await supabase.from("sales_orders")
    .select("*, customers(nama), customer_sites(nama), sales_order_items(id, qty_dasar, pricing_unit, harga_satuan, harga_standar, alasan_harga, estimasi_berat_gram, brands(nama), products(nama, sku, tracking))").eq("id", id).maybeSingle();
  if (!o) notFound();
  const [{ data: sj }, { data: faktur }] = await Promise.all([
    supabase.from("delivery_notes").select("id, nomor, tgl, status").eq("order_id", id).order("created_at", { ascending: false }),
    sesi.peran === "gudang" ? Promise.resolve({ data: [] }) : supabase.from("invoices").select("id, nomor, status, delivery_note_id").eq("order_id", id),
  ]);
  const sjAktif = sj?.find((d) => d.status === "aktif");
  const fakturAktif = faktur?.find((f) => f.status !== "batal");
  const st = STATUS_ORDER[o.status] ?? { label: o.status, nada: "info" as const };
  const total = o.sales_order_items.reduce((a, i) => a + (i.pricing_unit === "kg" ? Math.round(((i.estimasi_berat_gram ?? 0) * i.harga_satuan) / 1000) : i.qty_dasar * i.harga_satuan), 0);
  const kelasTaut = "inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink";
  const bisaBatal = admin && ["draft", "menunggu_persetujuan", "disetujui"].includes(o.status);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Order {o.nomor ?? "(draft)"}</h1><Lencana nada={st.nada}>{st.label}</Lencana>
        <Link href="/penjualan" className="ml-auto min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua penjualan</Link>
      </div>
      <Kartu className="grid gap-2 p-4 text-sm sm:grid-cols-3">
        <p><span className="text-muted">Pelanggan</span><br /><span className="font-medium">{o.customers?.nama}</span>{o.customer_sites?.nama && <span className="block text-sm text-muted">Proyek: {o.customer_sites.nama}</span>}</p>
        <p><span className="text-muted">Tanggal</span><br />{formatTanggal(o.tgl)}</p>
        <p><span className="text-muted">Perkiraan nilai</span><br /><span className="tabular-nums">{formatRupiah(total)}</span></p>
        {o.catatan && <p className="sm:col-span-3"><span className="text-muted">Catatan</span><br />{o.catatan}</p>}
      </Kartu>
      {o.flag_kredit && o.alasan_flag && <Pesan nada="warn">{o.alasan_flag}</Pesan>}
      {o.status === "batal" && o.batal_alasan && <Pesan nada="crit">Dibatalkan: {o.batal_alasan}</Pesan>}
      <Kartu>
        <ul className="divide-y divide-line">
          {o.sales_order_items.map((i) => {
            const kw = i.products?.tracking === "catch_weight";
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4">
                <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{i.products?.nama}</span><span className="text-xs text-muted">{i.products?.sku} · Merek {i.brands?.nama}</span></span>
                <span className="text-sm tabular-nums">{i.qty_dasar} {kw ? "karton" : "pack"}{i.estimasi_berat_gram ? ` · ±${formatBerat(i.estimasi_berat_gram)}` : ""}</span>
                <span className="text-sm tabular-nums">{formatRupiah(i.harga_satuan)} / {i.pricing_unit}</span>
                {i.alasan_harga && <span className="basis-full text-xs text-warn">Harga diubah{i.harga_standar != null ? ` (standar ${formatRupiah(i.harga_standar)})` : ""}: {i.alasan_harga}</span>}
              </li>
            );
          })}
        </ul>
      </Kartu>
      <div className="flex flex-wrap items-start gap-4">
        {admin && o.status === "menunggu_persetujuan" && <TombolSetujui id={o.id} />}
        {["owner", "admin", "gudang"].includes(sesi.peran) && o.status === "disetujui" && <Link href={`/penjualan/order/${o.id}/picking`} className={kelasTaut}>Siapkan barang (picking)</Link>}
        {admin && o.status === "dipick" && sjAktif && !fakturAktif && <TombolFaktur deliveryNoteId={sjAktif.id} />}
        {fakturAktif && <Link href={`/penjualan/faktur/${fakturAktif.id}`} className={kelasTaut}>Lihat faktur {fakturAktif.nomor}</Link>}
      </div>
      {!!sj?.length && (
        <section className="space-y-2"><h2 className="text-lg font-semibold">Surat jalan</h2>
          <Kartu><ul className="divide-y divide-line">{sj.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex-1">{d.nomor} · {formatTanggal(d.tgl)}</span>
              <Lencana nada={d.status === "aktif" ? "ok" : "crit"}>{d.status === "aktif" ? "Aktif" : "Batal"}</Lencana>
              {d.status === "aktif" && <Link href={`/api/surat-jalan/${d.id}/pdf`} target="_blank" className="text-sm font-medium text-accent underline">PDF</Link>}
            </li>))}</ul></Kartu></section>
      )}
      {admin && sjAktif && !fakturAktif && o.status === "dipick" && <FormBatalSJ id={sjAktif.id} orderId={o.id} />}
      {bisaBatal && <FormBatalOrder id={o.id} />}
    </div>
  );
}

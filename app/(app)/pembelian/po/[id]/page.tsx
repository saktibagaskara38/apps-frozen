import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { STATUS_PO } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";
import { KirimPO } from "@/components/pembelian/kirim-po";
import { normalisasiWa } from "@/lib/format/telepon";
import { teksPesananPO } from "@/lib/pembelian/restok";
import { HargaItemPO, TombolBatalPO, TombolPesanLagi, TombolPesanPO } from "../../aksi-dokumen";

export const metadata = { title: "Pesanan pembelian" };

export default async function DetailPO({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const lihatHarga = admin || sesi.peran === "keuangan";
  const supabase = await createClient();
  const { data: po } = await supabase.from("purchase_orders").select("*, suppliers(nama, telp), purchase_order_items(id, qty_pesan_dasar, product_id, brands(nama), products(nama, sku, tracking))").eq("id", id).maybeSingle();
  if (!po) notFound();
  const itemIds = po.purchase_order_items.map((i) => i.id);
  const [{ data: biaya }, { data: diterima }, { data: penerimaan }, { data: usaha }] = await Promise.all([
    lihatHarga && itemIds.length ? supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "po_item").in("ref_id", itemIds) : Promise.resolve({ data: [] }),
    supabase.from("goods_receipt_items").select("po_item_id, qty_diterima_dasar, qty_ditolak_dasar, goods_receipts!inner(status)").in("po_item_id", itemIds.length ? itemIds : ["00000000-0000-0000-0000-000000000000"]).eq("goods_receipts.status", "terkonfirmasi"),
    supabase.from("goods_receipts").select("id, nomor, tgl, status").eq("po_id", id).order("created_at", { ascending: false }),
    supabase.from("settings").select("nama_usaha").maybeSingle(),
  ]);
  const harga = new Map((biaya ?? []).map((b) => [b.ref_id, b.harga_per_unit]));
  const terima = new Map<string, number>();
  for (const r of diterima ?? []) if (r.po_item_id) terima.set(r.po_item_id, (terima.get(r.po_item_id) ?? 0) + r.qty_diterima_dasar - r.qty_ditolak_dasar);
  const st = STATUS_PO[po.status] ?? { label: po.status, nada: "info" as const };
  const bisaTerima = po.status === "dipesan" || po.status === "sebagian";
  const bisaKirim = Boolean(po.nomor) && po.status !== "draft" && po.status !== "batal" && ["owner", "admin", "keuangan"].includes(sesi.peran);
  const teksPO = bisaKirim ? teksPesananPO({
    usaha: usaha?.nama_usaha ?? "kami", nomor: po.nomor ?? "", pemasok: po.suppliers?.nama ?? "", tgl: po.tgl, tiba: po.tgl_perkiraan_tiba, catatan: po.catatan,
    baris: po.purchase_order_items.map((i) => ({ nama: `${i.products?.nama ?? ""}${i.brands?.nama ? ` (${i.brands.nama})` : ""}`, sku: i.products?.sku ?? "", qty: i.qty_pesan_dasar, satuan: i.products?.tracking === "catch_weight" ? "karton" : "pack" })),
    formatTanggal, formatRupiah,
  }) : "";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">PO {po.nomor ?? "(draft)"}</h1><Lencana nada={st.nada}>{st.label}</Lencana>
        <Link href="/pembelian" className="ml-auto min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua pembelian</Link>
      </div>
      <Kartu className="grid gap-2 p-4 text-sm sm:grid-cols-3">
        <p><span className="text-muted">Pemasok</span><br /><span className="font-medium">{po.suppliers?.nama}</span></p>
        <p><span className="text-muted">Tanggal</span><br />{formatTanggal(po.tgl)}</p>
        <p><span className="text-muted">Perkiraan tiba</span><br />{po.tgl_perkiraan_tiba ? formatTanggal(po.tgl_perkiraan_tiba) : "-"}</p>
        {po.catatan && <p className="sm:col-span-3"><span className="text-muted">Catatan</span><br />{po.catatan}</p>}
      </Kartu>
      <Kartu>
        <ul className="divide-y divide-line">
          {po.purchase_order_items.map((i) => {
            const kw = i.products?.tracking === "catch_weight";
            const sat = kw ? "kg" : "pack";
            const t = terima.get(i.id) ?? 0;
            return (
              <li key={i.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{i.products?.nama}</span><span className="text-xs text-muted">{i.products?.sku} · Merek {i.brands?.nama}</span></span>
                  <span className="text-sm tabular-nums">Pesan {i.qty_pesan_dasar} {kw ? "karton" : "pack"} · diterima {t}</span>
                  {lihatHarga && !admin && harga.get(i.id) != null && <span className="text-sm tabular-nums">{formatRupiah(harga.get(i.id)!)} / {sat}</span>}
                </div>
                {admin && po.status !== "batal" && <HargaItemPO poId={po.id} itemId={i.id} harga={harga.get(i.id) ?? null} satuan={sat} />}
              </li>
            );
          })}
        </ul>
      </Kartu>
      {admin && (
        <div className="flex flex-wrap items-start gap-4">
          {po.status === "draft" && <TombolPesanPO id={po.id} />}
          {bisaTerima && <Link href={`/pembelian/penerimaan/baru?po=${po.id}`} className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink">Terima barang dari PO ini</Link>}
          {po.status !== "draft" && <TombolPesanLagi id={po.id} />}
          {(po.status === "draft" || po.status === "dipesan") && <TombolBatalPO id={po.id} />}
        </div>
      )}
      {bisaKirim && po.nomor && <KirimPO nomor={po.nomor} pdfUrl={`/api/po/${po.id}/pdf`} teksAwal={teksPO} waNomor={po.suppliers?.telp ? normalisasiWa(po.suppliers.telp) : null} />}
      {!admin && bisaTerima && <Link href={`/pembelian/penerimaan/baru?po=${po.id}`} className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink">Terima barang dari PO ini</Link>}
      {!!penerimaan?.length && (
        <section className="space-y-2"><h2 className="text-lg font-semibold">Penerimaan</h2>
          <Kartu><ul className="divide-y divide-line">{penerimaan.map((g) => (
            <li key={g.id}><Link href={`/pembelian/penerimaan/${g.id}`} className="flex min-h-12 items-center justify-between gap-3 px-4 hover:bg-bg"><span>{g.nomor ?? "(draft)"} · {formatTanggal(g.tgl)}</span><Lencana nada={g.status === "terkonfirmasi" ? "ok" : g.status === "batal" ? "crit" : "info"}>{g.status}</Lencana></Link></li>
          ))}</ul></Kartu></section>
      )}
    </div>
  );
}

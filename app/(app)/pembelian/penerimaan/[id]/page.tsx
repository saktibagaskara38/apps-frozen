import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatBerat, formatRupiah, formatTanggal } from "@/lib/format";
import { STATUS_PENERIMAAN } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";
import { FormBatalPenerimaan, HargaPenerimaan, TombolKonfirmasi } from "../../aksi-dokumen";

export const metadata = { title: "Penerimaan barang" };

export default async function DetailPenerimaan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ info?: string }> }) {
  const { id } = await params;
  const { info } = await searchParams;
  const sesi = await ambilSesi();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const lihatHarga = admin || sesi.peran === "keuangan";
  const supabase = await createClient();
  const { data: g } = await supabase.from("goods_receipts")
    .select("*, suppliers(nama), purchase_orders(id, nomor), goods_receipt_items(*, products(nama, sku, tracking), locations(kode, nama))").eq("id", id).maybeSingle();
  if (!g) notFound();
  const itemIds = g.goods_receipt_items.map((i) => i.id);
  const poItemIds = g.goods_receipt_items.map((i) => i.po_item_id).filter((x): x is string => Boolean(x));
  const [{ data: usaha }, { data: biayaItem }, { data: biayaPO }, { data: biayaHdr }] = await Promise.all([
    supabase.from("settings").select("suhu_maks_terima_c").maybeSingle(),
    lihatHarga ? supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "receipt_item").in("ref_id", itemIds) : Promise.resolve({ data: [] }),
    lihatHarga && poItemIds.length ? supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "po_item").in("ref_id", poItemIds) : Promise.resolve({ data: [] }),
    lihatHarga ? supabase.from("line_costs").select("biaya_angkut, hpp_total").eq("ref_type", "receipt").eq("ref_id", id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const hItem = new Map((biayaItem ?? []).map((b) => [b.ref_id, b.harga_per_unit]));
  const hPO = new Map((biayaPO ?? []).map((b) => [b.ref_id, b.harga_per_unit]));
  const suhuMaks = usaha?.suhu_maks_terima_c ?? -18;
  const st = STATUS_PENERIMAAN[g.status] ?? { label: g.status, nada: "info" as const };
  const draft = g.status === "draft";
  const bolehAksi = admin || sesi.peran === "gudang";
  return (
    <div className="space-y-6">
      {info && <Pesan nada={info.startsWith("Penerimaan dikonfirmasi") ? "ok" : "warn"}>{info.slice(0, 300)}</Pesan>}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Penerimaan {g.nomor ?? "(draft)"}</h1><Lencana nada={st.nada}>{st.label}</Lencana>
        <Link href="/pembelian?t=terima" className="ml-auto min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua penerimaan</Link>
      </div>
      <Kartu className="grid gap-2 p-4 text-sm sm:grid-cols-4">
        <p><span className="text-muted">Pemasok</span><br /><span className="font-medium">{g.suppliers?.nama}</span></p>
        <p><span className="text-muted">Tanggal</span><br />{formatTanggal(g.tgl)}</p>
        <p><span className="text-muted">No. surat jalan pemasok</span><br />{g.no_surat_jalan_pemasok ?? "-"}</p>
        <p><span className="text-muted">PO</span><br />{g.purchase_orders ? <Link className="text-accent underline" href={`/pembelian/po/${g.purchase_orders.id}`}>{g.purchase_orders.nomor}</Link> : "Tanpa PO"}</p>
        {g.catatan && <p className="sm:col-span-4"><span className="text-muted">Catatan</span><br />{g.catatan}</p>}
        {g.batal_alasan && <p className="sm:col-span-4"><span className="text-muted">Alasan batal</span><br />{g.batal_alasan}</p>}
      </Kartu>

      <Kartu>
        <ul className="divide-y divide-line">
          {g.goods_receipt_items.map((i) => {
            const kw = i.products?.tracking === "catch_weight";
            const terima = i.qty_diterima_dasar - i.qty_ditolak_dasar;
            const suhuTinggi = i.suhu_terima_c !== null && Number(i.suhu_terima_c) > suhuMaks;
            const harga = hItem.get(i.id) ?? (i.po_item_id ? hPO.get(i.po_item_id) : null) ?? null;
            const gram = (i.berat_karton_gram ?? []).reduce((a, x) => a + x, 0);
            return (
              <li key={i.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{i.products?.nama}</span><span className="text-xs text-muted">{i.products?.sku} · batch {i.nomor_batch} · exp {formatTanggal(i.tgl_kedaluwarsa)}</span></span>
                  <span className="text-sm tabular-nums">Diterima {terima} {kw ? "karton" : "pack"}{i.qty_ditolak_dasar > 0 && ` (ditolak ${i.qty_ditolak_dasar})`}{kw && gram > 0 && ` · ${formatBerat(gram)}`}{kw && i.berat_rata && " · berat rata-rata"}</span>
                  <span className="text-sm text-muted">{i.locations?.kode} {i.locations?.nama}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {i.suhu_terima_c !== null && <Lencana nada={suhuTinggi ? "warn" : "ok"}>Suhu {i.suhu_terima_c} °C{suhuTinggi ? " (di atas batas)" : ""}</Lencana>}
                  {i.kondisi_kemasan === "rusak" && <Lencana nada="warn">Kemasan rusak</Lencana>}
                  {lihatHarga && !admin && harga != null && <span className="text-sm tabular-nums">{formatRupiah(harga)} / {kw ? "kg" : "pack"}</span>}
                </div>
                {admin && draft && <HargaPenerimaan receiptId={g.id} itemId={i.id} harga={harga} satuan={kw ? "kg" : "pack"} />}
                {i.catatan && <p className="text-sm text-muted">{i.catatan}</p>}
              </li>
            );
          })}
        </ul>
      </Kartu>

      {lihatHarga && (
        <Kartu className="space-y-2 p-4">
          <p className="text-sm">Ongkos angkut: <span className="font-medium tabular-nums">{formatRupiah(biayaHdr?.biaya_angkut ?? 0)}</span></p>
          {g.status === "terkonfirmasi" && biayaHdr?.hpp_total != null && <p className="text-sm">Total tagihan pemasok: <span className="font-semibold tabular-nums">{formatRupiah(biayaHdr.hpp_total)}</span></p>}
          {admin && draft && <HargaPenerimaan receiptId={g.id} ongkos={biayaHdr?.biaya_angkut ?? 0} />}
        </Kartu>
      )}

      {draft && bolehAksi && (
        <div className="space-y-4">
          {admin && g.goods_receipt_items.some((i) => (hItem.get(i.id) ?? (i.po_item_id ? hPO.get(i.po_item_id) : null)) == null) && (
            <Pesan nada="warn">Ada barang yang harga belinya belum diisi. Admin atau owner harus mengisinya sebelum penerimaan bisa dikonfirmasi.</Pesan>
          )}
          {!admin && <Pesan nada="info">Harga beli diisi oleh admin atau owner sebelum penerimaan dikonfirmasi.</Pesan>}
          <TombolKonfirmasi id={g.id} />
          <FormBatalPenerimaan id={g.id} draft />
        </div>
      )}
      {g.status === "terkonfirmasi" && admin && <FormBatalPenerimaan id={g.id} draft={false} />}
    </div>
  );
}

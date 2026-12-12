import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormPenerimaan, type BawaanProduk, type DariPO } from "../../form-penerimaan";

export const metadata = { title: "Terima barang" };

// Merek aktif milik produk; merek nonaktif tetap muncul bila sudah tercantum di PO yang sedang diterima.
const merekAktif = (a: Array<{ brands: { id: string; nama: string; aktif: boolean } | null }>, dariPO: Set<string>) =>
  a.flatMap((x) => (x.brands && (x.brands.aktif || dariPO.has(x.brands.id)) ? [{ id: x.brands.id, nama: x.brands.nama }] : [])).sort((x, y) => x.nama.localeCompare(y.nama));

export default async function PenerimaanBaru({ searchParams }: { searchParams: Promise<{ po?: string }> }) {
  const { po } = await searchParams;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "gudang"].includes(sesi.peran)) notFound();
  const bolehHarga = sesi.peran === "owner" || sesi.peran === "admin";
  const supabase = await createClient();
  const [{ data: pemasok }, { data: produk }, { data: lokasi }, { data: usaha }] = await Promise.all([
    supabase.from("suppliers").select("id, nama").eq("aktif", true).order("nama"),
    supabase.from("products").select("id, nama, sku, tracking, shelf_life_days, product_brands(brands(id, nama, aktif))").eq("aktif", true).order("nama"),
    supabase.from("locations").select("id, kode, nama, warehouses(nama)").eq("aktif", true).eq("tipe", "normal").order("kode"),
    supabase.from("settings").select("timezone, suhu_maks_terima_c").maybeSingle(),
  ]);

  // Isian otomatis per produk: lokasi simpan terakhir dan harga beli terakhir (harga hanya untuk owner/admin).
  const { data: terakhir } = await supabase.from("goods_receipt_items").select("id, product_id, location_id, created_at").order("created_at", { ascending: false }).limit(300);
  const lokasiAktif = new Set((lokasi ?? []).map((l) => l.id));
  const bawaan: Record<string, BawaanProduk> = {};
  for (const p of produk ?? []) bawaan[p.id] = { umur: p.shelf_life_days ?? null, lokasi: null, harga: null };
  const idTerakhir = new Map<string, string>();
  for (const t of terakhir ?? []) {
    const b = bawaan[t.product_id];
    if (b && !idTerakhir.has(t.product_id)) { idTerakhir.set(t.product_id, t.id); if (lokasiAktif.has(t.location_id)) b.lokasi = t.location_id; }
  }
  if (bolehHarga && idTerakhir.size) {
    const { data: h } = await supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "receipt_item").in("ref_id", [...idTerakhir.values()]);
    const peta = new Map((h ?? []).map((x) => [x.ref_id, x.harga_per_unit]));
    for (const [pid, rid] of idTerakhir) { const b = bawaan[pid]; if (b) b.harga = peta.get(rid) ?? null; }
  }

  let dariPO: DariPO | undefined;
  if (po && /^[0-9a-f-]{36}$/i.test(po)) {
    const { data } = await supabase.from("purchase_orders").select("id, supplier_id, status, purchase_order_items(id, product_id, brand_id, qty_pesan_dasar)").eq("id", po).maybeSingle();
    if (!data || (data.status !== "dipesan" && data.status !== "sebagian")) notFound();
    const ids = data.purchase_order_items.map((i) => i.id);
    const [{ data: sudah }, { data: harga }] = await Promise.all([
      supabase.from("goods_receipt_items").select("po_item_id, qty_diterima_dasar, qty_ditolak_dasar, goods_receipts!inner(status)").in("po_item_id", ids).eq("goods_receipts.status", "terkonfirmasi"),
      bolehHarga ? supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "po_item").in("ref_id", ids) : Promise.resolve({ data: [] }),
    ]);
    const terima = new Map<string, number>();
    for (const r of sudah ?? []) if (r.po_item_id) terima.set(r.po_item_id, (terima.get(r.po_item_id) ?? 0) + r.qty_diterima_dasar - r.qty_ditolak_dasar);
    const hargaPeta = new Map((harga ?? []).map((h) => [h.ref_id, h.harga_per_unit]));
    dariPO = {
      po_id: data.id, supplier_id: data.supplier_id,
      items: data.purchase_order_items.map((i) => ({ po_item_id: i.id, product_id: i.product_id, brand_id: i.brand_id, sisa: Math.max(0, i.qty_pesan_dasar - (terima.get(i.id) ?? 0)), harga: hargaPeta.get(i.id) ?? null })).filter((i) => i.sisa > 0),
    };
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Terima barang</h1>
      <FormPenerimaan pemasok={pemasok ?? []} produk={(produk ?? []).map((p) => ({ id: p.id, nama: p.nama, sku: p.sku, tracking: p.tracking, merek: merekAktif(p.product_brands, new Set(dariPO?.items.map((i) => i.brand_id))) }))} bolehHarga={bolehHarga} hariIni={hariIniDi(usaha?.timezone)} suhuMaks={usaha?.suhu_maks_terima_c ?? -18} dariPO={dariPO} bawaan={bawaan}
        lokasi={(lokasi ?? []).map((l) => ({ id: l.id, label: `${l.warehouses?.nama ?? ""} · ${l.kode} ${l.nama}` }))} />
    </div>
  );
}

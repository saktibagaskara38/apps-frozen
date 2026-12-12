import { susunSaran, type RiwayatBeli, type SaranPemasok, type StokProduk } from "@/lib/pembelian/restok";
import { createClient } from "@/lib/supabase/server";

/** Ambil data dan susun saran restok per pemasok. Harga beli hanya terisi bila peran boleh melihatnya (RLS). */
export async function ambilSaranRestok(): Promise<{ saran: SaranPemasok[]; satuan: Record<string, string>; pemasok: Array<{ id: string; nama: string }> }> {
  const hasil = await ambilSaranTanpaMerek();
  if (!hasil.saran.length) return hasil;
  // Stok minimum per produk; merek yang disarankan = merek aktif dengan stok dapat dijual paling sedikit.
  const supabase = await createClient();
  const ids = hasil.saran.flatMap((g) => g.baris.map((b) => b.product_id));
  const { data: m } = await supabase.from("v_stock_brand").select("product_id, brand_id, merek, saldo_dapat_dijual").eq("merek_aktif", true).in("product_id", ids);
  const terpilih = new Map<string, { id: string; nama: string; saldo: number }>();
  for (const r of m ?? []) {
    if (!r.product_id || !r.brand_id) continue;
    const saldo = Number(r.saldo_dapat_dijual ?? 0); const ada = terpilih.get(r.product_id);
    if (!ada || saldo < ada.saldo || (saldo === ada.saldo && (r.merek ?? "") < ada.nama)) terpilih.set(r.product_id, { id: r.brand_id, nama: r.merek ?? "", saldo });
  }
  return { ...hasil, saran: hasil.saran.map((g) => ({ ...g, baris: g.baris.map((b) => { const x = terpilih.get(b.product_id); return x ? { ...b, brand_id: x.id, merek: x.nama } : b; }) })) };
}

async function ambilSaranTanpaMerek(): Promise<{ saran: SaranPemasok[]; satuan: Record<string, string>; pemasok: Array<{ id: string; nama: string }> }> {
  const supabase = await createClient();
  const { data: bawah } = await supabase.from("v_stock_product").select("product_id, produk, sku, tracking, min_stock, saldo_dapat_dijual").eq("aktif", true).eq("di_bawah_minimum", true);
  if (!bawah?.length) return { saran: [], satuan: {}, pemasok: [] };
  const idProduk = bawah.map((b) => b.product_id).filter((x): x is string => Boolean(x));
  const [{ data: terbuka }, { data: riwayatMentah }, { data: pemasok }] = await Promise.all([
    supabase.from("purchase_order_items").select("product_id, purchase_orders!inner(status)").in("product_id", idProduk).in("purchase_orders.status", ["dipesan", "sebagian"]),
    supabase.from("purchase_order_items").select("id, product_id, qty_pesan_dasar, created_at, purchase_orders!inner(supplier_id, status)").in("product_id", idProduk).neq("purchase_orders.status", "batal").order("created_at", { ascending: false }).limit(500),
    supabase.from("suppliers").select("id, nama").eq("aktif", true),
  ]);
  const riwayat = new Map<string, RiwayatBeli & { itemId: string }>();
  for (const r of riwayatMentah ?? []) if (!riwayat.has(r.product_id)) riwayat.set(r.product_id, { itemId: r.id, supplier_id: r.purchase_orders?.supplier_id ?? null, qty: r.qty_pesan_dasar, harga: null });
  // Produk yang belum pernah di-PO: pakai pemasok dan jumlah dari penerimaan terakhir.
  const tanpa = idProduk.filter((id) => !riwayat.has(id));
  if (tanpa.length) {
    const { data: terima } = await supabase.from("goods_receipt_items").select("product_id, qty_diterima_dasar, created_at, goods_receipts!inner(supplier_id, status)")
      .in("product_id", tanpa).neq("goods_receipts.status", "batal").order("created_at", { ascending: false }).limit(500);
    for (const t of terima ?? []) if (!riwayat.has(t.product_id)) riwayat.set(t.product_id, { itemId: "", supplier_id: t.goods_receipts?.supplier_id ?? null, qty: t.qty_diterima_dasar, harga: null });
  }
  const itemIdsPO = [...riwayat.values()].map((r) => r.itemId).filter(Boolean);
  if (itemIdsPO.length) {
    const { data: harga } = await supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "po_item").in("ref_id", itemIdsPO);
    const peta = new Map((harga ?? []).map((h) => [h.ref_id, h.harga_per_unit]));
    for (const r of riwayat.values()) r.harga = peta.get(r.itemId) ?? null;
  }
  const aktif = new Set((pemasok ?? []).map((p) => p.id));
  for (const [k, r] of riwayat) if (r.supplier_id && !aktif.has(r.supplier_id)) riwayat.set(k, { ...r, supplier_id: null });
  const stok: StokProduk[] = bawah.map((b) => ({ product_id: b.product_id ?? "", produk: b.produk ?? "", sku: b.sku ?? "", min_stock: b.min_stock ?? 0, saldo: Number(b.saldo_dapat_dijual ?? 0) }));
  const satuan = Object.fromEntries(bawah.map((b) => [b.product_id ?? "", b.tracking === "catch_weight" ? "karton" : "pack"]));
  const saran = susunSaran({ stok, riwayat, terbuka: new Set((terbuka ?? []).map((t) => t.product_id)), namaPemasok: new Map((pemasok ?? []).map((p) => [p.id, p.nama])) });
  return { saran, satuan, pemasok: [...(pemasok ?? [])].sort((a, b) => a.nama.localeCompare(b.nama)) };
}


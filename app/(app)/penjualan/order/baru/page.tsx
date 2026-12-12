import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormOrder } from "../../form-order";

export const metadata = { title: "Order baru" };

export default async function OrderBaru() {
  const sesi = await ambilSesi();
  if (!["owner", "admin", "sales"].includes(sesi.peran)) notFound();
  const supabase = await createClient();
  const [{ data: pelanggan }, { data: produk }, { data: usaha }, { data: stokMerek }, { data: proyek }] = await Promise.all([
    supabase.from("customers").select("id, nama").eq("aktif", true).order("nama"),
    supabase.from("products").select("id, nama, sku, tracking, pricing_unit").eq("aktif", true).order("nama"),
    supabase.from("settings").select("timezone").maybeSingle(),
    supabase.from("v_stock_brand").select("product_id, brand_id, merek, merek_aktif, saldo_dapat_dijual").eq("merek_aktif", true).order("merek"),
    supabase.from("customer_sites").select("id, customer_id, nama").eq("aktif", true).order("nama"),
  ]);
  const merekPerProduk = new Map<string, Array<{ id: string; nama: string; stok: number }>>();
  for (const m of stokMerek ?? []) {
    if (!m.product_id || !m.brand_id) continue;
    const a = merekPerProduk.get(m.product_id) ?? [];
    a.push({ id: m.brand_id, nama: m.merek ?? "", stok: Number(m.saldo_dapat_dijual ?? 0) });
    merekPerProduk.set(m.product_id, a);
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Order baru</h1>
      <FormOrder proyek={proyek ?? []} pelanggan={pelanggan ?? []} produk={(produk ?? []).map((p) => ({ ...p, merek: merekPerProduk.get(p.id) ?? [] }))} hariIni={hariIniDi(usaha?.timezone)} />
    </div>
  );
}

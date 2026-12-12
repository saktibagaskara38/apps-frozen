import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormPicking, type BarisPick, type UsulPick } from "../../../form-picking";

export const metadata = { title: "Picking" };

export default async function Picking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "gudang"].includes(sesi.peran)) notFound();
  const supabase = await createClient();
  const { data: o } = await supabase.from("sales_orders").select("id, nomor, status, customers(nama), sales_order_items(id, qty_dasar, brands(nama), products(nama, sku, tracking))").eq("id", id).maybeSingle();
  if (!o || o.status !== "disetujui") notFound();
  const usul: UsulPick[] = [];
  await Promise.all(o.sales_order_items.map(async (it) => {
    const { data } = await supabase.rpc("suggest_fefo_picks", { p_order_item: it.id });
    for (const r of data ?? []) usul.push({ order_item_id: it.id, batch_id: r.batch_id, nomor_batch: r.nomor_batch, tgl_kedaluwarsa: r.tgl_kedaluwarsa, location_id: r.location_id, carton_id: r.carton_id, qty_dasar: r.qty_dasar, berat_gram: r.berat_gram, kurang: r.kurang });
  }));
  const baris: BarisPick[] = o.sales_order_items.map((it) => ({ id: it.id, nama: it.products?.nama ?? "", sku: it.products?.sku ?? "", merek: it.brands?.nama ?? "", tracking: it.products?.tracking ?? "fixed", qty: it.qty_dasar }));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Picking order {o.nomor} · {o.customers?.nama}</h1>
      <FormPicking orderId={o.id} baris={baris} usul={usul} />
    </div>
  );
}

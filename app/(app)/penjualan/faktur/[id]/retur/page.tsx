import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormRetur } from "../../../form-retur";

export const metadata = { title: "Retur penjualan" };

export default async function Retur({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  const supabase = await createClient();
  const { data: f } = await supabase.from("invoices").select("id, nomor, status, customers(nama), invoice_items(id, deskripsi, nomor_batch, qty_dasar, berat_gram, products(tracking))").eq("id", id).maybeSingle();
  if (!f || (f.status !== "terbit" && f.status !== "lunas")) notFound();
  const { data: sudah } = await supabase.from("sales_return_items").select("invoice_item_id, qty_dasar, sales_returns!inner(status)").in("invoice_item_id", f.invoice_items.map((i) => i.id)).eq("sales_returns.status", "aktif");
  const dikembalikan = new Map<string, number>();
  for (const r of sudah ?? []) dikembalikan.set(r.invoice_item_id, (dikembalikan.get(r.invoice_item_id) ?? 0) + r.qty_dasar);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Retur faktur {f.nomor} · {f.customers?.nama}</h1>
      <FormRetur invoiceId={f.id} items={f.invoice_items.map((i) => ({ id: i.id, deskripsi: i.deskripsi, batch: i.nomor_batch, maks: i.qty_dasar - (dikembalikan.get(i.id) ?? 0), catchWeight: i.products?.tracking === "catch_weight" }))} />
    </div>
  );
}

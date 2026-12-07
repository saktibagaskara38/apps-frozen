import Link from "next/link";
import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormHarga } from "./form-harga";

export const metadata = { title: "Ubah daftar harga" };
const SATUAN = { pack: "pack", karton: "karton", kg: "kg" } as const;

export default async function DetailDaftarHarga({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const supabase = await createClient();
  const { data: d } = await supabase.from("price_lists").select("id, nama").eq("id", id).maybeSingle();
  if (!d) notFound();
  const [{ data: produk }, { data: harga }] = await Promise.all([
    supabase.from("products").select("id, sku, nama, pricing_unit").eq("aktif", true).order("nama"),
    supabase.from("price_list_items").select("product_id, harga").eq("price_list_id", id),
  ]);
  const peta = new Map((harga ?? []).map((h) => [h.product_id, h.harga]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Daftar harga: {d.nama}</h1>
        <Link href="/daftar-harga" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua daftar harga</Link>
      </div>
      <p className="max-w-prose text-sm text-muted">Kosongkan kolom harga untuk melepas produk dari daftar ini.</p>
      <FormHarga daftarId={d.id} bolehUbah={sesi.peran === "owner" || sesi.peran === "admin"}
        baris={(produk ?? []).map((p) => ({ id: p.id, sku: p.sku, nama: p.nama, satuan: SATUAN[p.pricing_unit], harga: peta.get(p.id) ?? null }))} />
    </div>
  );
}

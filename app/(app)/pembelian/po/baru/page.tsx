import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormPO } from "../../form-po";

export const metadata = { title: "PO baru" };

const merekAktif = (a: Array<{ brands: { id: string; nama: string; aktif: boolean } | null }>) =>
  a.flatMap((x) => (x.brands?.aktif ? [{ id: x.brands.id, nama: x.brands.nama }] : [])).sort((x, y) => x.nama.localeCompare(y.nama));

export default async function POBaru() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  const supabase = await createClient();
  const [{ data: pemasok }, { data: produk }, { data: usaha }] = await Promise.all([
    supabase.from("suppliers").select("id, nama").eq("aktif", true).order("nama"),
    supabase.from("products").select("id, nama, sku, tracking, product_brands(brands(id, nama, aktif))").eq("aktif", true).order("nama"),
    supabase.from("settings").select("timezone").maybeSingle(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Pesanan pembelian baru</h1>
      <FormPO pemasok={pemasok ?? []} produk={(produk ?? []).map(({ product_brands, ...p }) => ({ ...p, merek: merekAktif(product_brands) }))} hariIni={hariIniDi(usaha?.timezone)} />
    </div>
  );
}

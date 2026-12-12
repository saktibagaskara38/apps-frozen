import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormProduk } from "../form-produk";

export const metadata = { title: "Produk baru" };

export default async function ProdukBaru() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  const supabase = await createClient();
  const { data: kategori } = await supabase.from("categories").select("id, nama").eq("aktif", true).order("nama");
  const { data: merek } = await supabase.from("brands").select("id, nama").eq("aktif", true).order("nama");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Produk baru</h1>
      <FormProduk kategori={kategori ?? []} merek={merek ?? []} bolehUbah />
    </div>
  );
}

import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormProduk } from "../form-produk";

export const metadata = { title: "Ubah produk" };

export default async function UbahProduk({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  const supabase = await createClient();
  const { data: p } = await supabase.from("products").select("*, product_uoms(nama, faktor_ke_dasar), product_brands(brand_id)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: kategori } = await supabase.from("categories").select("id, nama").order("nama");
  const idMerek = p.product_brands.map((b) => b.brand_id);
  const { data: semuaMerek } = await supabase.from("brands").select("id, nama, aktif").order("nama");
  // Merek nonaktif tetap tampil bila masih dipakai produk ini, agar tidak hilang diam-diam saat disimpan.
  const merek = (semuaMerek ?? []).filter((m) => m.aktif || idMerek.includes(m.id)).map(({ id, nama }) => ({ id, nama }));
  const karton = p.product_uoms.find((u) => u.nama.toLowerCase() === "karton");
  const bolehUbah = sesi.peran === "owner" || sesi.peran === "admin";
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{bolehUbah ? "Ubah produk" : "Detail produk"}</h1>
      <FormProduk bolehUbah={bolehUbah} kategori={kategori ?? []} merek={merek}
        awal={{ id: p.id, sku: p.sku, nama: p.nama, category_id: p.category_id, tracking: p.tracking, pricing_unit: p.pricing_unit,
          isi_per_karton: p.tracking === "fixed" && karton && karton.faktor_ke_dasar > 1 ? karton.faktor_ke_dasar : null,
          shelf_life_days: p.shelf_life_days, min_stock: p.min_stock, izin_edar_bpom: p.izin_edar_bpom, halal_no: p.halal_no, stok_awal_selesai: p.stok_awal_selesai, aktif: p.aktif, brand_ids: idMerek }} />
    </div>
  );
}

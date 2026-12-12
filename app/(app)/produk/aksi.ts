"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { galatDari, izinkan, kosongKeNull, pesanDb, teks, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaMerekProduk, skemaNama, skemaProduk } from "@/lib/validasi/master";

const KOLOM = ["sku", "nama", "category_id", "tracking", "pricing_unit", "isi_per_karton", "shelf_life_days", "min_stock", "izin_edar_bpom", "halal_no", "stok_awal_selesai", "aktif"] as const;

export async function simpanProduk(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const mentah: Record<string, unknown> = {};
  for (const k of KOLOM) mentah[k] = form.get(k) ?? "";
  const p = skemaProduk.safeParse(mentah);
  if (!p.success) return { errors: galatDari(p.error) };
  const { isi_per_karton, ...v } = p.data;
  const merek = skemaMerekProduk.safeParse(form.getAll("brand_id").map(String).filter(Boolean));
  if (!merek.success) return { errors: { brand_id: merek.error.issues[0]?.message ?? "Pilih minimal satu merek" } };

  const supabase = await createClient();
  const id = kosongKeNull(teks(form, "id"));
  const baris = { ...v, base_uom: v.tracking === "catch_weight" ? "karton" : "pack" };
  let produkId = id;
  if (id) {
    const { error } = await supabase.from("products").update(baris).eq("id", id);
    if (error) return { error: pesanDb(error, "Gagal menyimpan produk.") };
  } else {
    const { data, error } = await supabase.from("products").insert({ ...baris, created_by: izin.sesi.userId }).select("id").single();
    if (error) return { error: error.code === "23505" ? "SKU sudah dipakai produk lain." : pesanDb(error, "Gagal menyimpan produk.") };
    produkId = data.id;
  }
  if (produkId) {
    // Hanya tambah yang baru dan lepas yang dihapus: merek yang sudah dipakai stok/transaksi dilindungi database.
    const { data: lama } = await supabase.from("product_brands").select("brand_id").eq("product_id", produkId);
    const idLama = (lama ?? []).map((x) => x.brand_id);
    const tambah = merek.data.filter((b) => !idLama.includes(b));
    const lepas = idLama.filter((b) => !merek.data.includes(b));
    if (tambah.length) {
      const { error: eTambah } = await supabase.from("product_brands").insert(tambah.map((brand_id) => ({ product_id: produkId, brand_id })));
      if (eTambah) return { error: "Produk tersimpan, tetapi merek gagal disimpan. Buka produk lagi dan simpan ulang." };
    }
    if (lepas.length) {
      const { error: eLepas } = await supabase.from("product_brands").delete().eq("product_id", produkId).in("brand_id", lepas);
      if (eLepas) return { errors: { brand_id: eLepas.message?.includes("sudah dipakai") ? eLepas.message : "Merek tidak bisa dilepas karena sudah dipakai di stok atau transaksi produk ini." } };
    }
  }
  if (produkId && v.tracking === "fixed") {
    const { data: ada } = await supabase.from("product_uoms").select("id").eq("product_id", produkId).ilike("nama", "karton").maybeSingle();
    if (isi_per_karton || ada) {
      const faktor = isi_per_karton ?? 1;
      const { error } = ada
        ? await supabase.from("product_uoms").update({ faktor_ke_dasar: faktor }).eq("id", ada.id)
        : await supabase.from("product_uoms").insert({ product_id: produkId, nama: "karton", faktor_ke_dasar: faktor, created_by: izin.sesi.userId });
      if (error) return { error: "Produk tersimpan, tetapi isi per karton gagal disimpan." };
    }
  }
  revalidatePath("/produk");
  redirect("/produk?tersimpan=1");
}

export async function simpanMerek(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const p = skemaNama.safeParse({ nama: form.get("nama"), aktif: form.get("aktif") ?? "on" });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const id = kosongKeNull(teks(form, "id"));
  const { error } = id
    ? await supabase.from("brands").update({ nama: p.data.nama, aktif: form.get("aktif") === "on" }).eq("id", id)
    : await supabase.from("brands").insert({ nama: p.data.nama, created_by: izin.sesi.userId });
  if (error) return { error: error.code === "23505" ? "Nama merek sudah ada." : pesanDb(error) };
  revalidatePath("/produk/merek");
  return { ok: true };
}

export async function simpanKategori(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const p = skemaNama.safeParse({ nama: form.get("nama"), aktif: form.get("aktif") ?? "on" });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const id = kosongKeNull(teks(form, "id"));
  const { error } = id
    ? await supabase.from("categories").update({ nama: p.data.nama, aktif: form.get("aktif") === "on" }).eq("id", id)
    : await supabase.from("categories").insert({ nama: p.data.nama, created_by: izin.sesi.userId });
  if (error) return { error: error.code === "23505" ? "Nama kategori sudah ada." : pesanDb(error) };
  revalidatePath("/produk/kategori");
  return { ok: true };
}

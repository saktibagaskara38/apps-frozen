"use server";

import { revalidatePath } from "next/cache";
import { izinkan } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { MAKS_BARIS_IMPOR, periksaProduk, type BarisCsv, type HasilBaris } from "@/lib/validasi/impor";

type DataProduk = Extract<ReturnType<typeof periksaProduk>, { data: unknown }>["data"];
export type HasilImpor = { error?: string; hasil?: HasilBaris[]; tersimpan?: number };

export async function imporProduk(baris: BarisCsv[], simpan: boolean): Promise<HasilImpor> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  if (!Array.isArray(baris) || baris.length === 0) return { error: "Berkas tidak berisi baris data." };
  if (baris.length > MAKS_BARIS_IMPOR) return { error: `Maksimal ${MAKS_BARIS_IMPOR} baris per impor.` };

  const supabase = await createClient();
  const [{ data: kat }, { data: ada }] = await Promise.all([
    supabase.from("categories").select("id, nama"),
    supabase.from("products").select("sku"),
  ]);
  const kategori = new Map<string, string>((kat ?? []).map((k) => [k.nama.toLowerCase(), k.id]));
  const skuAda = new Set((ada ?? []).map((p) => p.sku));
  const dalamBerkas = new Set<string>();

  const hasil: HasilBaris[] = [];
  const siap: Array<{ no: number; baris: DataProduk }> = [];
  for (const b of baris) {
    const r = periksaProduk(b.nilai, kategori);
    if (r.error !== undefined || !r.data) { hasil.push({ no: b.no, ok: false, pesan: r.error ?? "Baris tidak valid" }); continue; }
    if (skuAda.has(r.data.sku)) { hasil.push({ no: b.no, ok: false, pesan: `SKU ${r.data.sku} sudah ada di sistem.` }); continue; }
    if (dalamBerkas.has(r.data.sku)) { hasil.push({ no: b.no, ok: false, pesan: `SKU ${r.data.sku} muncul dua kali di berkas.` }); continue; }
    dalamBerkas.add(r.data.sku);
    hasil.push({ no: b.no, ok: true, pesan: "Siap diimpor" });
    siap.push({ no: b.no, baris: r.data });
  }
  if (!simpan) return { hasil };

  // Merek yang belum ada dibuat otomatis (huruf besar/kecil tidak dibedakan).
  const merekId = new Map<string, string>();
  const { data: merekAda } = await supabase.from("brands").select("id, nama");
  for (const m of merekAda ?? []) merekId.set(m.nama.toLowerCase(), m.id);
  for (const nama of new Set(siap.flatMap((s) => s.baris.merek))) {
    if (merekId.has(nama.toLowerCase())) continue;
    const { data, error } = await supabase.from("brands").insert({ nama, created_by: izin.sesi.userId }).select("id").single();
    if (!error && data) merekId.set(nama.toLowerCase(), data.id);
  }

  let tersimpan = 0;
  for (const { no, baris: d } of siap) {
    const { isi_per_karton, merek, ...v } = d;
    const { data, error } = await supabase.from("products")
      .insert({ ...v, base_uom: v.tracking === "catch_weight" ? "karton" : "pack", created_by: izin.sesi.userId }).select("id").single();
    const h = hasil.find((x) => x.no === no)!;
    if (error || !data) { h.ok = false; h.pesan = "Gagal disimpan."; continue; }
    const idMerek = merek.map((m) => merekId.get(m.toLowerCase()));
    if (idMerek.some((x) => !x)) {
      await supabase.from("products").delete().eq("id", data.id);
      h.ok = false; h.pesan = "Merek gagal dibuat; produk tidak disimpan."; continue;
    }
    const { error: eMerek } = await supabase.from("product_brands").insert(idMerek.map((brand_id) => ({ product_id: data.id, brand_id: brand_id! })));
    if (eMerek) { await supabase.from("products").delete().eq("id", data.id); h.ok = false; h.pesan = "Merek gagal disimpan; produk tidak disimpan."; continue; }
    if (v.tracking === "fixed" && isi_per_karton) {
      const { error: e2 } = await supabase.from("product_uoms").insert({ product_id: data.id, nama: "karton", faktor_ke_dasar: isi_per_karton, created_by: izin.sesi.userId });
      if (e2) { h.ok = false; h.pesan = "Produk tersimpan, isi per karton gagal."; tersimpan++; continue; }
    }
    h.pesan = "Tersimpan";
    tersimpan++;
  }
  revalidatePath("/produk");
  return { hasil, tersimpan };
}

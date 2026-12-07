"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { galatDari, izinkan, pesanDb, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaHarga, skemaNama } from "@/lib/validasi/master";

export async function tambahDaftarHarga(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const p = skemaNama.safeParse({ nama: form.get("nama"), aktif: "on" });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("price_lists").insert({ nama: p.data.nama, created_by: izin.sesi.userId });
  if (error) return { error: error.code === "23505" ? "Nama daftar harga sudah ada." : pesanDb(error) };
  revalidatePath("/daftar-harga");
  return { ok: true };
}

/** Simpan harga banyak produk sekaligus. Kolom harga kosong = hapus harga produk dari daftar ini. */
export async function simpanHargaDaftar(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("price_list_id"));
  if (!id.success) return { error: "Daftar harga tidak valid." };
  const supabase = await createClient();
  const upsert: Array<{ price_list_id: string; product_id: string; harga: number; created_by: string }> = [];
  const hapus: string[] = [];
  const errors: Record<string, string> = {};
  for (const [kunci, nilai] of form.entries()) {
    if (!kunci.startsWith("h_")) continue;
    const produk = kunci.slice(2);
    if (!z.string().uuid().safeParse(produk).success) continue;
    const t = String(nilai).trim();
    if (t === "") { hapus.push(produk); continue; }
    const h = skemaHarga.safeParse(t);
    if (!h.success) { errors[kunci] = h.error.issues[0]?.message ?? "Harga tidak valid"; continue; }
    upsert.push({ price_list_id: id.data, product_id: produk, harga: h.data, created_by: izin.sesi.userId });
  }
  if (Object.keys(errors).length) return { errors, error: "Ada harga yang tidak valid. Perbaiki lalu simpan lagi." };
  if (upsert.length) {
    const { error } = await supabase.from("price_list_items").upsert(upsert, { onConflict: "price_list_id,product_id" });
    if (error) return { error: pesanDb(error, "Gagal menyimpan harga.") };
  }
  if (hapus.length) {
    const { error } = await supabase.from("price_list_items").delete().eq("price_list_id", id.data).in("product_id", hapus);
    if (error) return { error: pesanDb(error, "Gagal menyimpan harga.") };
  }
  revalidatePath(`/daftar-harga/${id.data}`);
  return { ok: true };
}

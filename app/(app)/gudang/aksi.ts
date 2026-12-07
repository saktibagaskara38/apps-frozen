"use server";

import { revalidatePath } from "next/cache";
import { galatDari, izinkan, kosongKeNull, pesanDb, teks, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaGudang, skemaLokasi } from "@/lib/validasi/master";

export async function simpanGudang(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = kosongKeNull(teks(form, "id"));
  const p = skemaGudang.safeParse({ nama: form.get("nama"), alamat: form.get("alamat") ?? "", aktif: id ? form.get("aktif") : "on" });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("warehouses").update(p.data).eq("id", id)
    : await supabase.from("warehouses").insert({ ...p.data, created_by: izin.sesi.userId });
  if (error) return { error: pesanDb(error, "Gagal menyimpan gudang.") };
  revalidatePath("/gudang");
  return { ok: true };
}

export async function simpanLokasi(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = kosongKeNull(teks(form, "id"));
  const p = skemaLokasi.safeParse({ warehouse_id: form.get("warehouse_id"), kode: form.get("kode"), nama: form.get("nama"), tipe: form.get("tipe"), aktif: id ? form.get("aktif") : "on" });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("locations").update({ kode: p.data.kode, nama: p.data.nama, tipe: p.data.tipe, aktif: p.data.aktif }).eq("id", id)
    : await supabase.from("locations").insert({ ...p.data, created_by: izin.sesi.userId });
  if (error) return { error: error.code === "23505" ? "Kode lokasi sudah dipakai di gudang ini." : pesanDb(error, "Gagal menyimpan lokasi.") };
  revalidatePath("/gudang");
  return { ok: true };
}

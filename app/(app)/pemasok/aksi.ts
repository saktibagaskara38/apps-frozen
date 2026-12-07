"use server";

import { revalidatePath } from "next/cache";
import { galatDari, izinkan, kosongKeNull, pesanDb, teks, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaPemasok } from "@/lib/validasi/master";

export async function simpanPemasok(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const p = skemaPemasok.safeParse({ nama: form.get("nama"), kontak: form.get("kontak") ?? "", telp: form.get("telp") ?? "", alamat: form.get("alamat") ?? "", aktif: form.get("aktif") });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const id = kosongKeNull(teks(form, "id"));
  const { error } = id
    ? await supabase.from("suppliers").update(p.data).eq("id", id)
    : await supabase.from("suppliers").insert({ ...p.data, aktif: true, created_by: izin.sesi.userId });
  if (error) return { error: pesanDb(error, "Gagal menyimpan pemasok.") };
  revalidatePath("/pemasok");
  return { ok: true };
}

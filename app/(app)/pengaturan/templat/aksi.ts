"use server";

import { revalidatePath } from "next/cache";
import { galatDari, izinkan, pesanDb, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaTemplat } from "@/lib/validasi/keuangan";

export async function simpanTemplat(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner");
  if ("error" in izin) return { error: izin.error };
  const p = skemaTemplat.safeParse(Object.fromEntries(form));
  if (!p.success) return { errors: galatDari(p.error), error: "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const nilai = { kode: p.data.kode, nama: p.data.nama, isi: p.data.isi, aktif: p.data.aktif, urutan: p.data.urutan };
  const { error } = p.data.id ? await supabase.from("message_templates").update(nilai).eq("id", p.data.id) : await supabase.from("message_templates").insert(nilai);
  if (error) return error.code === "23505" ? { errors: { kode: "Kode ini sudah dipakai templat lain" } } : { error: pesanDb(error) };
  revalidatePath("/pengaturan/templat");
  return { ok: true };
}

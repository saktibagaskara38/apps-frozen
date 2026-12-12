"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { galatDari, izinkan, pesanDb, teks, kosongKeNull, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";

const MAKS_BUKTI = 5 * 1024 * 1024;
const JENIS_BUKTI: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

const skemaBiaya = z.object({
  category_id: z.string().uuid("Pilih kategori"),
  tgl: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  jumlah: z.coerce.number({ error: "Jumlah harus berupa angka" }).int("Jumlah harus bilangan bulat").min(1, "Jumlah minimal Rp1").max(10_000_000_000, "Jumlah terlalu besar"),
  catatan: z.string().trim().max(300, "Maksimal 300 karakter"),
  vehicle_id: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid("Kendaraan tidak valid").nullable()),
  penerima: z.string().trim().max(80, "Maksimal 80 karakter").refine((v) => v === "" || v.length >= 2, "Minimal 2 karakter").transform((v) => (v === "" ? null : v)),
});

export async function catatBiaya(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const p = skemaBiaya.safeParse({ category_id: teks(form, "category_id"), tgl: teks(form, "tgl"), jumlah: teks(form, "jumlah"), catatan: teks(form, "catatan"), vehicle_id: teks(form, "vehicle_id"), penerima: teks(form, "penerima") });
  if (!p.success) return { errors: galatDari(p.error), error: "Ada isian yang perlu diperbaiki." };
  const berkas = form.get("bukti");
  let path: string | null = null;
  const supabase = await createClient();
  if (berkas instanceof File && berkas.size > 0) {
    const ext = JENIS_BUKTI[berkas.type];
    if (!ext) return { errors: { bukti: "Bukti harus berupa foto (JPG, PNG, WebP) atau PDF" } };
    if (berkas.size > MAKS_BUKTI) return { errors: { bukti: "Ukuran bukti maksimal 5 MB" } };
    path = `biaya/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("bukti").upload(path, berkas, { contentType: berkas.type, upsert: false });
    if (error) return { error: "Gagal mengunggah bukti. Coba lagi atau simpan tanpa bukti." };
  }
  const { error } = await supabase.from("expenses").insert({ category_id: p.data.category_id, tgl: p.data.tgl, jumlah: p.data.jumlah, catatan: kosongKeNull(p.data.catatan), bukti_path: path, vehicle_id: p.data.vehicle_id, penerima: p.data.penerima });
  if (error) {
    if (path) await supabase.storage.from("bukti").remove([path]);
    return { error: pesanDb(error, "Gagal menyimpan biaya.") };
  }
  revalidatePath("/biaya"); revalidatePath("/laporan");
  return { ok: true };
}

export async function batalkanBiaya(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const supabase = await createClient();
  const { data, error } = await supabase.from("expenses").update({ status: "batal", batal_alasan: alasan.data }).eq("id", id.data).eq("status", "aktif").select("id");
  if (error) return { error: pesanDb(error, "Gagal membatalkan biaya.") };
  if (!data?.length) return { error: "Biaya sudah dibatalkan atau tidak ditemukan." };
  revalidatePath("/biaya"); revalidatePath("/laporan");
  return { ok: true };
}

export async function tambahKategoriBiaya(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const nama = z.string().trim().min(2, "Nama minimal 2 karakter").max(60, "Nama maksimal 60 karakter").safeParse(form.get("nama"));
  if (!nama.success) return { errors: { nama: nama.error.issues[0]?.message ?? "Nama tidak valid" } };
  const supabase = await createClient();
  const { error } = await supabase.from("expense_categories").insert({ nama: nama.data });
  if (error) return error.code === "23505" ? { errors: { nama: "Kategori ini sudah ada" } } : { error: pesanDb(error) };
  revalidatePath("/biaya");
  return { ok: true };
}

export async function tambahKendaraan(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const nama = z.string().trim().min(2, "Nama minimal 2 karakter").max(60, "Nama maksimal 60 karakter").safeParse(form.get("nama"));
  const plat = z.string().trim().max(20, "Plat maksimal 20 karakter").safeParse(form.get("plat") ?? "");
  if (!nama.success) return { errors: { nama: nama.error.issues[0]?.message ?? "Nama tidak valid" } };
  if (!plat.success) return { errors: { plat: plat.error.issues[0]?.message ?? "Plat tidak valid" } };
  const supabase = await createClient();
  const { error } = await supabase.from("vehicles").insert({ nama: nama.data, plat: kosongKeNull(plat.data), created_by: izin.sesi.userId });
  if (error) return error.code === "23505" ? { errors: { nama: "Kendaraan ini sudah ada" } } : { error: pesanDb(error, "Gagal menyimpan kendaraan.") };
  revalidatePath("/biaya");
  return { ok: true };
}

export async function ubahAktifKendaraan(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.from("vehicles").update({ aktif: form.get("aktif") === "1" }).eq("id", id.data);
  if (error) return { error: pesanDb(error, "Gagal mengubah kendaraan.") };
  revalidatePath("/biaya");
  return { ok: true };
}

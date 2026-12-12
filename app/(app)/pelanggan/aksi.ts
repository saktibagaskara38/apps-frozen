"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { galatDari, izinkan, kosongKeNull, pesanDb, teks, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaHarga, skemaPelanggan, skemaProyek } from "@/lib/validasi/master";

const KOLOM = ["nama", "tipe", "price_list_id", "sales_user_id", "limit_kredit", "tempo_hari", "alamat", "telp", "wa_nomor", "boleh_diingatkan", "aktif"] as const;

export async function simpanPelanggan(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const mentah: Record<string, unknown> = {};
  for (const k of KOLOM) mentah[k] = form.get(k) ?? "";
  const p = skemaPelanggan.safeParse(mentah);
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const id = kosongKeNull(teks(form, "id"));
  const { error } = id
    ? await supabase.from("customers").update(p.data).eq("id", id)
    : await supabase.from("customers").insert({ ...p.data, created_by: izin.sesi.userId });
  if (error) return { error: pesanDb(error, "Gagal menyimpan pelanggan.") };
  revalidatePath("/pelanggan");
  redirect("/pelanggan?tersimpan=1");
}

export async function simpanHargaKhusus(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const customer = z.string().uuid().safeParse(form.get("customer_id"));
  const produk = z.string().uuid("Pilih produk").safeParse(form.get("product_id"));
  const harga = skemaHarga.safeParse(form.get("harga"));
  if (!customer.success) return { error: "Pelanggan tidak valid." };
  if (!produk.success || !harga.success) return { errors: { ...(produk.success ? {} : { product_id: "Pilih produk" }), ...(harga.success ? {} : { harga: harga.error.issues[0]?.message ?? "Harga tidak valid" }) } };
  const supabase = await createClient();
  const { error } = await supabase.from("customer_prices")
    .upsert({ customer_id: customer.data, product_id: produk.data, harga: harga.data, created_by: izin.sesi.userId }, { onConflict: "customer_id,product_id" });
  if (error) return { error: pesanDb(error, "Gagal menyimpan harga khusus.") };
  revalidatePath(`/pelanggan/${customer.data}`);
  return { ok: true };
}

export async function hapusHargaKhusus(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  const customer = z.string().uuid().safeParse(form.get("customer_id"));
  if (!id.success || !customer.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.from("customer_prices").delete().eq("id", id.data);
  if (error) return { error: pesanDb(error, "Gagal menghapus harga khusus.") };
  revalidatePath(`/pelanggan/${customer.data}`);
  return { ok: true };
}

export async function simpanProyek(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const customer = z.string().uuid().safeParse(form.get("customer_id"));
  if (!customer.success) return { error: "Pelanggan tidak valid." };
  const p = skemaProyek.safeParse({ nama: form.get("nama") ?? "", alamat: form.get("alamat") ?? "" });
  if (!p.success) return { errors: galatDari(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("customer_sites").insert({ ...p.data, customer_id: customer.data, created_by: izin.sesi.userId });
  if (error) return { error: error.code === "23505" ? "Nama proyek ini sudah ada untuk pelanggan tersebut." : pesanDb(error, "Gagal menyimpan proyek.") };
  revalidatePath(`/pelanggan/${customer.data}`);
  return { ok: true };
}

export async function ubahAktifProyek(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  const customer = z.string().uuid().safeParse(form.get("customer_id"));
  if (!id.success || !customer.success) return { error: "Data tidak valid." };
  const aktif = form.get("aktif") === "1";
  const supabase = await createClient();
  const { error } = await supabase.from("customer_sites").update({ aktif }).eq("id", id.data).eq("customer_id", customer.data);
  if (error) return { error: pesanDb(error, "Gagal mengubah status proyek.") };
  revalidatePath(`/pelanggan/${customer.data}`);
  return { ok: true };
}

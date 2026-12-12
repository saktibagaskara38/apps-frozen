"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { galatJalur, izinkan, teks, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaPembayaran } from "@/lib/validasi/keuangan";

const sebagaiGalat = (e: { message?: string; code?: string } | null, bawaan: string) =>
  e?.message && (e.code === "P0001" || e.code === "42501") ? e.message : bawaan;
const bacaPayload = (form: FormData): unknown => { try { return JSON.parse(teks(form, "payload")); } catch { return null; } };

export async function catatPembayaran(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const p = skemaPembayaran.safeParse(bacaPayload(form));
  if (!p.success) return { errors: galatJalur(p.error), error: p.error.issues[0]?.message ?? "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const alokasi = p.data.alokasi.filter((a) => a.jumlah > 0);
  const { data, error } = await supabase.rpc("record_payment", {
    p_customer: p.data.customer_id, p_tgl: p.data.tgl, p_metode: p.data.metode, p_jumlah: p.data.jumlah, p_alloc: alokasi, p_catatan: p.data.catatan ?? undefined,
  });
  if (error) return { error: sebagaiGalat(error, "Gagal mencatat pembayaran.") };
  revalidatePath("/piutang"); revalidatePath(`/piutang/${p.data.customer_id}`);
  redirect(`/piutang/${p.data.customer_id}?bayar=${data}`);
}

/** Alokasikan saldo lebih bayar suatu pembayaran ke faktur terbuka. */
export async function alokasikanSaldo(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const pay = z.string().uuid().safeParse(form.get("payment_id"));
  const inv = z.string().uuid().safeParse(form.get("invoice_id"));
  const cust = z.string().uuid().safeParse(form.get("customer_id"));
  const jml = z.coerce.number().int().min(1, "Jumlah minimal Rp1").safeParse(form.get("jumlah"));
  if (!pay.success || !inv.success || !cust.success) return { error: "Data tidak valid." };
  if (!jml.success) return { errors: { jumlah: jml.error.issues[0]?.message ?? "Jumlah tidak valid" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("allocate_payment", { p_payment: pay.data, p_alloc: [{ invoice_id: inv.data, jumlah: jml.data }] });
  if (error) return { error: sebagaiGalat(error, "Gagal mengalokasikan.") };
  revalidatePath(`/piutang/${cust.data}`); revalidatePath("/piutang");
  return { ok: true };
}

export async function batalkanPembayaran(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  const cust = z.string().uuid().safeParse(form.get("customer_id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success || !cust.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_document", { p_type: "pembayaran", p_id: id.data, p_alasan: alasan.data });
  if (error) return { error: sebagaiGalat(error, "Gagal membatalkan pembayaran.") };
  revalidatePath(`/piutang/${cust.data}`); revalidatePath("/piutang");
  return { ok: true };
}

/** Catat bahwa pengingat sudah dikirim (setelah pengguna mengonfirmasi). Pesan final disimpan apa adanya. */
export async function catatPengingat(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const cust = z.string().uuid().safeParse(form.get("customer_id"));
  const inv = z.string().uuid().nullable().safeParse(form.get("invoice_id") || null);
  const tpl = z.string().uuid().nullable().safeParse(form.get("template_id") || null);
  const isi = z.string().trim().min(5).max(4000).safeParse(form.get("isi"));
  if (!cust.success || !inv.success || !tpl.success || !isi.success) return { error: "Data pengingat tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.from("payment_reminders").insert({ customer_id: cust.data, invoice_id: inv.data, template_id: tpl.data, isi_final: isi.data });
  if (error) return { error: "Gagal mencatat pengingat." };
  revalidatePath(`/piutang/${cust.data}`);
  return { ok: true };
}

const skemaSaldoAwal = z.object({
  customer_id: z.string().uuid("Pelanggan tidak valid"),
  jumlah: z.coerce.number({ error: "Jumlah harus berupa angka" }).int("Jumlah harus bilangan bulat").min(1, "Jumlah minimal Rp1").max(100_000_000_000, "Jumlah terlalu besar"),
  tgl: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  jatuh_tempo: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Tanggal tidak valid"),
  site_id: z.string().uuid().or(z.literal("")),
  catatan: z.string().trim().max(300, "Maksimal 300 karakter"),
});

/** Catat tagihan lama pelanggan sebelum aplikasi dipakai (faktur saldo awal, tanpa item). */
export async function catatSaldoAwal(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const p = skemaSaldoAwal.safeParse({ customer_id: teks(form, "customer_id"), jumlah: teks(form, "jumlah"), tgl: teks(form, "tgl"), jatuh_tempo: teks(form, "jatuh_tempo"), site_id: teks(form, "site_id"), catatan: teks(form, "catatan") });
  if (!p.success) return { errors: galatJalur(p.error), error: "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("catat_saldo_piutang_awal", {
    p_customer: p.data.customer_id, p_jumlah: p.data.jumlah, p_tgl: p.data.tgl,
    p_jatuh_tempo: p.data.jatuh_tempo || undefined, p_catatan: p.data.catatan || undefined, p_site: p.data.site_id || undefined,
  });
  if (error) return { error: sebagaiGalat(error, "Gagal mencatat saldo awal.") };
  revalidatePath("/piutang"); revalidatePath(`/piutang/${p.data.customer_id}`);
  return { ok: true };
}

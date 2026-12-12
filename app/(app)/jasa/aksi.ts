"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { galatDari, izinkan, kosongKeNull, pesanDb, teks, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";

const sebagaiGalat = (e: { message?: string; code?: string }, bawaan: string) =>
  e.message && (e.code === "P0001" || e.code === "42501") ? e.message : pesanDb(e, bawaan);
const tgl = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");
const rupiah = (label: string, min = 0) => z.coerce.number({ error: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`).min(min, min > 0 ? `${label} minimal Rp${min}` : `${label} tidak boleh negatif`).max(100_000_000_000, `${label} terlalu besar`);
const kosongAtau = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), s.optional());

const skemaKontrak = z.object({
  customer_id: z.string().uuid("Pilih pelanggan"),
  nama: z.string().trim().min(2, "Minimal 2 huruf").max(80, "Maksimal 80 karakter"),
  tarif_tetap: rupiah("Tarif tetap"),
  satuan: z.enum(["kg", "karton", "pallet", "m3"], { error: "Pilih satuan" }),
  tarif_per_satuan: rupiah("Tarif per satuan"),
  catatan: z.string().trim().max(300, "Maksimal 300 karakter"),
}).refine((v) => v.tarif_tetap > 0 || v.tarif_per_satuan > 0, { path: ["tarif_tetap"], message: "Isi tarif tetap, tarif per satuan, atau keduanya" });

export async function buatKontrakSewa(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const p = skemaKontrak.safeParse({ customer_id: teks(form, "customer_id"), nama: teks(form, "nama"), tarif_tetap: teks(form, "tarif_tetap") || "0", satuan: teks(form, "satuan"), tarif_per_satuan: teks(form, "tarif_per_satuan") || "0", catatan: teks(form, "catatan") });
  if (!p.success) return { errors: galatDari(p.error), error: "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const { error } = await supabase.from("storage_contracts").insert({ ...p.data, catatan: kosongKeNull(p.data.catatan) });
  if (error) return { error: sebagaiGalat(error, "Gagal menyimpan kontrak.") };
  revalidatePath("/jasa");
  return { ok: true };
}

export async function ubahAktifKontrak(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.from("storage_contracts").update({ aktif: form.get("aktif") === "1" }).eq("id", id.data);
  if (error) return { error: sebagaiGalat(error, "Gagal mengubah kontrak.") };
  revalidatePath("/jasa");
  return { ok: true };
}

const skemaTagihan = z.object({
  contract_id: z.string().uuid("Kontrak tidak valid"),
  periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Pilih bulan"),
  qty: z.coerce.number({ error: "Volume harus berupa angka" }).min(0, "Volume tidak boleh negatif").max(1_000_000_000, "Volume terlalu besar"),
  jatuh_tempo: kosongAtau(tgl),
});

export async function terbitkanTagihanSewa(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const p = skemaTagihan.safeParse({ contract_id: teks(form, "contract_id"), periode: teks(form, "periode"), qty: teks(form, "qty") || "0", jatuh_tempo: teks(form, "jatuh_tempo") });
  if (!p.success) return { errors: galatDari(p.error), error: "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("terbit_tagihan_sewa", { p_contract: p.data.contract_id, p_periode: `${p.data.periode}-01`, p_qty: p.data.qty, p_jatuh_tempo: p.data.jatuh_tempo });
  if (error) return { error: sebagaiGalat(error, "Gagal menerbitkan tagihan.") };
  revalidatePath("/jasa"); revalidatePath("/piutang");
  return { ok: true };
}

const skemaTrip = z.object({
  customer_id: z.string().uuid("Pilih pelanggan"),
  tgl,
  asal: z.string().trim().max(80, "Maksimal 80 karakter"),
  tujuan: z.string().trim().max(80, "Maksimal 80 karakter"),
  vehicle_id: kosongAtau(z.string().uuid("Kendaraan tidak valid")),
  sopir: z.string().trim().max(80, "Maksimal 80 karakter").refine((v) => v === "" || v.length >= 2, "Minimal 2 huruf"),
  tagihan: rupiah("Tagihan", 1),
  uang_jalan: rupiah("Uang jalan"),
  bbm: rupiah("BBM"),
  fee: rupiah("Fee"),
  biaya_lain: rupiah("Biaya lain"),
  jatuh_tempo: kosongAtau(tgl),
  catatan: z.string().trim().max(300, "Maksimal 300 karakter"),
});

export async function catatTrip(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const n = (k: string) => teks(form, k) || "0";
  const p = skemaTrip.safeParse({ customer_id: teks(form, "customer_id"), tgl: teks(form, "tgl"), asal: teks(form, "asal"), tujuan: teks(form, "tujuan"), vehicle_id: teks(form, "vehicle_id"), sopir: teks(form, "sopir"),
    tagihan: teks(form, "tagihan"), uang_jalan: n("uang_jalan"), bbm: n("bbm"), fee: n("fee"), biaya_lain: n("biaya_lain"), jatuh_tempo: teks(form, "jatuh_tempo"), catatan: teks(form, "catatan") });
  if (!p.success) return { errors: galatDari(p.error), error: "Ada isian yang perlu diperbaiki." };
  const d = p.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("catat_trip_ekspedisi", { p_customer: d.customer_id, p_tgl: d.tgl, p_asal: d.asal, p_tujuan: d.tujuan, p_vehicle: d.vehicle_id ?? (null as unknown as string), p_sopir: d.sopir,
    p_tagihan: d.tagihan, p_uang_jalan: d.uang_jalan, p_bbm: d.bbm, p_fee: d.fee, p_biaya_lain: d.biaya_lain, p_jatuh_tempo: d.jatuh_tempo, p_catatan: d.catatan });
  if (error) return { error: sebagaiGalat(error, "Gagal mencatat trip.") };
  revalidatePath("/jasa"); revalidatePath("/piutang");
  return { ok: true };
}

const skemaBiayaTrip = z.object({ id: z.string().uuid(), uang_jalan: rupiah("Uang jalan"), bbm: rupiah("BBM"), fee: rupiah("Fee"), biaya_lain: rupiah("Biaya lain") });

export async function ubahBiayaTrip(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "keuangan");
  if ("error" in izin) return { error: izin.error };
  const n = (k: string) => teks(form, k) || "0";
  const p = skemaBiayaTrip.safeParse({ id: teks(form, "id"), uang_jalan: n("uang_jalan"), bbm: n("bbm"), fee: n("fee"), biaya_lain: n("biaya_lain") });
  if (!p.success) return { errors: galatDari(p.error), error: "Ada isian yang perlu diperbaiki." };
  const { id, ...biaya } = p.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("transport_trips").update(biaya).eq("id", id).select("id");
  if (error) return { error: sebagaiGalat(error, "Gagal mengubah biaya trip.") };
  if (!data?.length) return { error: "Trip tidak ditemukan." };
  revalidatePath("/jasa");
  return { ok: true };
}

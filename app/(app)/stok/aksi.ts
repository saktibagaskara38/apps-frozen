"use server";

import { revalidatePath } from "next/cache";
import { galatJalur, izinkan, type Status } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { skemaKoreksi, skemaPindah } from "@/lib/validasi/stok";

const pesanRpc = (e: { message?: string; code?: string }, bawaan: string) => (e.message && (e.code === "P0001" || e.code === "42501") ? e.message : bawaan);

export async function pindahStok(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "gudang");
  if ("error" in izin) return { error: izin.error };
  const kartonDipilih = form.getAll("carton_ids");
  // Berat variabel: jumlah dihitung dari karton yang dipilih.
  const p = skemaPindah.safeParse({ batch_id: form.get("batch_id"), from: form.get("from"), to: form.get("to"), qty: kartonDipilih.length > 0 ? kartonDipilih.length : form.get("qty"), carton_ids: kartonDipilih, catatan: form.get("catatan") ?? "" });
  if (!p.success) return { errors: galatJalur(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("move_stock", { p_batch: p.data.batch_id, p_from: p.data.from, p_to: p.data.to, p_qty: p.data.qty, p_carton_ids: p.data.carton_ids, p_catatan: p.data.catatan ?? undefined });
  if (error) return { error: pesanRpc(error, "Gagal memindahkan stok.") };
  revalidatePath("/stok", "layout");
  return { ok: true };
}

/** Pembuangan (jumlah dibuang) atau opname (jumlah hitungan fisik; selisih dihitung server dari saldo saat ini). */
export async function koreksiStok(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "gudang");
  if ("error" in izin) return { error: izin.error };
  const p = skemaKoreksi.safeParse({ batch_id: form.get("batch_id"), location_id: form.get("location_id"), jenis: form.get("jenis"), qty: form.get("qty"), carton_ids: form.getAll("carton_ids"), alasan: form.get("alasan") });
  if (!p.success) return { errors: galatJalur(p.error) };
  const supabase = await createClient();
  const { data: bal } = await supabase.from("v_stock_balance").select("saldo_dasar").eq("batch_id", p.data.batch_id).eq("location_id", p.data.location_id).maybeSingle();
  const saldo = bal?.saldo_dasar ?? 0;

  let delta: number;
  if (p.data.jenis === "buang") {
    if (p.data.qty < 1) return { errors: { qty: "Jumlah dibuang minimal 1" } };
    if (p.data.qty > saldo) return { errors: { qty: `Jumlah melebihi stok di lokasi ini (${saldo})` } };
    delta = -p.data.qty;
  } else {
    delta = p.data.qty - saldo;
    if (delta === 0) return { error: "Hitungan fisik sama dengan stok di sistem. Tidak ada yang perlu dikoreksi." };
  }
  const { error } = await supabase.rpc("adjust_stock", {
    p_batch: p.data.batch_id, p_location: p.data.location_id, p_jenis: p.data.jenis === "buang" ? "buang" : "penyesuaian",
    p_qty_delta: delta, p_carton_ids: p.data.carton_ids, p_alasan: p.data.alasan,
  });
  if (error) return { error: pesanRpc(error, "Gagal menyimpan koreksi stok.") };
  revalidatePath("/stok", "layout");
  return { ok: true };
}

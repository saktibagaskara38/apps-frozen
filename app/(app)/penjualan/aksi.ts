"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { galatJalur, izinkan, teks, type Status } from "@/lib/aksi/util";
import { bacaBeratKg } from "@/lib/format/berat";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { beratReturGram, skemaRetur } from "@/lib/validasi/keuangan";
import { perkiraanBeratGram, skemaOrder, skemaPicking } from "@/lib/validasi/penjualan";

const sebagaiGalat = (e: { message?: string; code?: string } | null, bawaan: string) =>
  e?.message && (e.code === "P0001" || e.code === "42501") ? e.message : bawaan;
const bacaPayload = (form: FormData): unknown => { try { return JSON.parse(teks(form, "payload")); } catch { return null; } };

export type InfoPelanggan = { harga: Record<string, number | null>; piutang: number; limit: number; tempo: number; terlambatMaks: number };

/** Harga produk untuk pelanggan (harga khusus, kalau tidak daftar harga) dan posisi piutangnya. */
export async function infoPelanggan(customerId: string): Promise<InfoPelanggan | null> {
  const id = z.string().uuid().safeParse(customerId);
  if (!id.success) return null;
  const izin = await izinkan("owner", "admin", "sales");
  if ("error" in izin) return null;
  const supabase = await createClient();
  const [{ data: pel }, { data: produk }, { data: saldo }] = await Promise.all([
    supabase.from("customers").select("limit_kredit, tempo_hari").eq("id", id.data).maybeSingle(),
    supabase.from("products").select("id").eq("aktif", true),
    supabase.from("v_invoice_balance").select("sisa, hari_terlambat").eq("customer_id", id.data).gt("sisa", 0),
  ]);
  if (!pel) return null;
  const harga: Record<string, number | null> = {};
  await Promise.all((produk ?? []).map(async (p) => {
    const { data } = await supabase.rpc("resolve_price", { p_customer: id.data, p_product: p.id });
    harga[p.id] = data == null ? null : Number(data);
  }));
  return {
    harga, limit: Number(pel.limit_kredit), tempo: pel.tempo_hari,
    piutang: (saldo ?? []).reduce((a, b) => a + Number(b.sisa), 0),
    terlambatMaks: Math.max(0, ...(saldo ?? []).map((b) => Number(b.hari_terlambat ?? 0))),
  };
}

/** Buat order lalu kirim. Harga dikunci di server dari daftar harga; input harga dari klien tidak dipakai. */
export async function buatOrder(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "sales");
  if ("error" in izin) return { error: izin.error };
  const p = skemaOrder.safeParse(bacaPayload(form));
  if (!p.success) return { errors: galatJalur(p.error), error: "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const { data: produk } = await supabase.from("products").select("id, nama, tracking, pricing_unit").in("id", p.data.items.map((i) => i.product_id));
  const peta = new Map((produk ?? []).map((x) => [x.id, x]));
  const { data: pasangan } = await supabase.from("product_brands").select("product_id, brand_id, brands!inner(aktif)").in("product_id", p.data.items.map((i) => i.product_id));
  const merekSah = new Set((pasangan ?? []).filter((x) => x.brands?.aktif).map((x) => `${x.product_id}:${x.brand_id}`));

  const errors: Record<string, string> = {};
  const baris = await Promise.all(p.data.items.map(async (it, i) => {
    const pr = peta.get(it.product_id);
    if (!pr) { errors[`items.${i}.product_id`] = "Produk tidak ditemukan"; return null; }
    if (!merekSah.has(`${it.product_id}:${it.brand_id}`)) { errors[`items.${i}.brand_id`] = "Merek tidak sesuai dengan produk ini"; return null; }
    const { data: harga } = await supabase.rpc("resolve_price", { p_customer: p.data.customer_id, p_product: it.product_id });
    if (harga == null) { errors[`items.${i}.product_id`] = `Belum ada harga ${pr.nama} untuk pelanggan ini. Minta admin mengisi daftar harga.`; return null; }
    const b = perkiraanBeratGram(it.berat_kg_text);
    if (b.galat) { errors[`items.${i}.berat_kg_text`] = b.galat; return null; }
    if (pr.pricing_unit === "kg" && b.gram == null) { errors[`items.${i}.berat_kg_text`] = "Isi perkiraan berat total (kg) agar nilai order terhitung"; return null; }
    return { it, pr, harga: Number(harga), gram: pr.tracking === "catch_weight" ? b.gram : null };
  }));
  if (Object.keys(errors).length) return { errors, error: "Ada isian yang perlu diperbaiki." };

  const { data: order, error } = await supabase.from("sales_orders")
    .insert({ customer_id: p.data.customer_id, tgl: p.data.tgl, catatan: p.data.catatan ?? null, sales_user_id: izin.sesi.userId })
    .select("id").single();
  if (error || !order) return { error: sebagaiGalat(error, "Gagal membuat order. Coba lagi.") };
  const { error: e2 } = await supabase.from("sales_order_items").insert(
    baris.map((b) => ({ order_id: order.id, product_id: b!.it.product_id, brand_id: b!.it.brand_id, qty_dasar: b!.it.qty, pricing_unit: b!.pr.pricing_unit, harga_satuan: b!.harga, estimasi_berat_gram: b!.gram })),
  );
  if (e2) {
    await supabase.from("sales_orders").update({ status: "batal", batal_alasan: "Gagal menyimpan item" }).eq("id", order.id);
    return { error: "Gagal menyimpan barang order. Order dibatalkan, coba lagi." };
  }
  const { error: e3 } = await supabase.rpc("submit_sales_order", { p_order: order.id });
  if (e3) return { error: sebagaiGalat(e3, "Order tersimpan sebagai draft, tetapi gagal dikirim.") };
  revalidatePath("/penjualan");
  redirect(`/penjualan/order/${order.id}`);
}

export async function setujuiOrder(_prev: Status, form: FormData): Promise<Status> {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_sales_order", { p_order: id.data });
  if (error) return { error: sebagaiGalat(error, "Gagal menyetujui order.") };
  revalidatePath(`/penjualan/order/${id.data}`);
  revalidatePath("/penjualan");
  return { ok: true };
}

export async function batalkanOrder(_prev: Status, form: FormData): Promise<Status> {
  const id = z.string().uuid().safeParse(form.get("id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const supabase = await createClient();
  const { data, error } = await supabase.from("sales_orders").update({ status: "batal", batal_alasan: alasan.data })
    .eq("id", id.data).in("status", ["draft", "menunggu_persetujuan", "disetujui"]).select("id");
  if (error) return { error: "Gagal membatalkan order." };
  if (!data?.length) return { error: "Order ini sudah di-picking atau selesai. Batalkan surat jalan/fakturnya lebih dulu." };
  revalidatePath(`/penjualan/order/${id.data}`);
  revalidatePath("/penjualan");
  return { ok: true };
}

/** Konfirmasi picking: server memeriksa FEFO, stok, dan berat timbang di fungsi database. */
export async function konfirmasiPicking(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "gudang");
  if ("error" in izin) return { error: izin.error };
  const p = skemaPicking.safeParse(bacaPayload(form));
  if (!p.success) return { errors: galatJalur(p.error), error: p.error.issues[0]?.message ?? "Ada isian yang perlu diperbaiki." };
  const idLama = new Set(p.data.lama.map((l) => l.order_item_id));
  if (p.data.picks.some((k) => idLama.has(k.order_item_id))) return { error: "Satu baris order hanya boleh memakai stok tercatat atau stok lama, tidak keduanya." };
  const errors: Record<string, string> = {};
  const picks: Record<string, unknown>[] = p.data.picks.map((k, i) => {
    let berat: number | undefined;
    if (k.berat_text.trim() !== "") {
      const b = bacaBeratKg(k.berat_text);
      if (b.galat || b.gram.length !== 1) errors[`picks.${i}.berat_text`] = b.galat ?? "Isi satu angka berat";
      else berat = b.gram[0];
    }
    return { order_item_id: k.order_item_id, batch_id: k.batch_id, location_id: k.location_id ?? undefined, carton_id: k.carton_id ?? undefined, qty_dasar: k.qty_dasar, berat_gram: berat, alasan_ganti_batch: k.alasan_ganti_batch || undefined };
  });
  if (p.data.lama.length) {
    const ids = [...new Set(p.data.lama.map((l) => l.order_item_id))];
    const { data: items } = await (await createClient()).from("sales_order_items").select("id, products(tracking)").eq("order_id", p.data.order_id).in("id", ids);
    const tracking = new Map((items ?? []).map((it) => [it.id, it.products?.tracking]));
    p.data.lama.forEach((l, i) => {
      const t = tracking.get(l.order_item_id);
      if (!t) { errors[`lama.${i}.jumlah`] = "Baris order tidak cocok dengan order ini"; return; }
      const spec: Record<string, unknown> = { alasan: l.alasan };
      if (l.tgl_kedaluwarsa) spec.tgl_kedaluwarsa = l.tgl_kedaluwarsa;
      if (t === "catch_weight") {
        const b = bacaBeratKg(l.berat_text);
        if (b.galat || b.gram.length !== 1) { errors[`lama.${i}.berat_text`] = b.galat ?? "Isi perkiraan berat per karton, contoh 10,2"; return; }
        // Satu karton = satu pick, masing-masing dengan perkiraan berat yang sama.
        for (let n = 0; n < l.jumlah; n++) picks.push({ order_item_id: l.order_item_id, belum_tercatat: { ...spec, berat_gram: b.gram[0] } });
      } else {
        picks.push({ order_item_id: l.order_item_id, belum_tercatat: { ...spec, qty_dasar: l.jumlah } });
      }
    });
  }
  if (Object.keys(errors).length) return { errors, error: "Ada isian yang tidak valid." };
  const supabase = await createClient();
  const { data: dn, error } = await supabase.rpc("confirm_picks", { p_order: p.data.order_id, p_picks: picks as Json });
  if (error) return { error: sebagaiGalat(error, "Gagal menyimpan picking.") };
  revalidatePath("/penjualan"); revalidatePath("/stok");
  redirect(`/penjualan/order/${p.data.order_id}?sj=${dn}`);
}

export async function terbitkanFaktur(_prev: Status, form: FormData): Promise<Status> {
  const dn = z.string().uuid().safeParse(form.get("delivery_note_id"));
  if (!dn.success) return { error: "Data tidak valid." };
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const supabase = await createClient();
  const { data: inv, error } = await supabase.rpc("issue_invoice", { p_delivery_note: dn.data });
  if (error) return { error: sebagaiGalat(error, "Gagal menerbitkan faktur.") };
  revalidatePath("/penjualan");
  redirect(`/penjualan/faktur/${inv}`);
}

export async function batalkanFaktur(_prev: Status, form: FormData): Promise<Status> {
  const id = z.string().uuid().safeParse(form.get("id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_document", { p_type: "faktur", p_id: id.data, p_alasan: alasan.data });
  if (error) return { error: sebagaiGalat(error, "Gagal membatalkan faktur.") };
  revalidatePath(`/penjualan/faktur/${id.data}`);
  revalidatePath("/penjualan");
  return { ok: true };
}

export async function batalkanSuratJalan(_prev: Status, form: FormData): Promise<Status> {
  const id = z.string().uuid().safeParse(form.get("id"));
  const order = z.string().uuid().safeParse(form.get("order_id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success || !order.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_document", { p_type: "surat_jalan", p_id: id.data, p_alasan: alasan.data });
  if (error) return { error: sebagaiGalat(error, "Gagal membatalkan surat jalan.") };
  revalidatePath(`/penjualan/order/${order.data}`); revalidatePath("/stok");
  return { ok: true };
}

export async function buatRetur(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const p = skemaRetur.safeParse(bacaPayload(form));
  if (!p.success) return { errors: galatJalur(p.error), error: p.error.issues[0]?.message ?? "Ada isian yang perlu diperbaiki." };
  const errors: Record<string, string> = {};
  const items = p.data.items.map((it, i) => {
    if (it.qty === 0) return null;
    const b = beratReturGram(it.berat_text);
    if (b.galat) errors[`items.${i}.berat_text`] = b.galat;
    return { invoice_item_id: it.invoice_item_id, qty_dasar: it.qty, berat_gram: b.gram ?? undefined, nasib: it.nasib };
  }).filter((x) => x !== null);
  if (Object.keys(errors).length) return { errors, error: "Ada berat yang tidak valid." };
  if (!items.length) return { error: "Isi jumlah retur minimal satu barang." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_sales_return", { p_invoice: p.data.invoice_id, p_alasan: p.data.alasan, p_items: items, p_catatan: p.data.catatan ?? undefined });
  if (error) return { error: sebagaiGalat(error, "Gagal membuat retur.") };
  revalidatePath(`/penjualan/faktur/${p.data.invoice_id}`); revalidatePath("/stok"); revalidatePath("/piutang");
  redirect(`/penjualan/faktur/${p.data.invoice_id}`);
}

export async function batalkanRetur(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  const inv = z.string().uuid().safeParse(form.get("invoice_id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success || !inv.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_document", { p_type: "retur", p_id: id.data, p_alasan: alasan.data });
  if (error) return { error: sebagaiGalat(error, "Gagal membatalkan retur.") };
  revalidatePath(`/penjualan/faktur/${inv.data}`); revalidatePath("/stok");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { galatJalur, izinkan, teks, type Status } from "@/lib/aksi/util";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { periksaBeratItem, skemaPenerimaan, skemaPO } from "@/lib/validasi/pembelian";

// Pesan dari RAISE EXCEPTION di fungsi database (kode P0001 atau 42501) sudah berbahasa Indonesia dan aman ditampilkan.
const sebagaiGalat = (e: { message?: string; code?: string } | null, bawaan: string) =>
  e?.message && (e.code === "P0001" || e.code === "42501") ? e.message : bawaan;

function bacaPayload(form: FormData): unknown {
  try { return JSON.parse(teks(form, "payload")); } catch { return null; }
}

async function hariIniUsaha(): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("timezone").maybeSingle();
  return hariIniDi(data?.timezone);
}

type DataPO = { supplier_id: string; tgl: string; tgl_perkiraan_tiba: string | null; catatan?: string | null; items: Array<{ product_id: string; brand_id: string; qty: number; harga: number | null }> };

/** Simpan PO draft beserta item dan harga beli (harga hanya bisa diisi owner/admin, sesuai RLS). Mengembalikan id PO. */
async function simpanPO(data: DataPO): Promise<{ id: string } | { error: string }> {
  const supabase = await createClient();
  const { data: pasangan } = await supabase.from("product_brands").select("product_id, brand_id").in("product_id", data.items.map((i) => i.product_id));
  const sah = new Set((pasangan ?? []).map((x) => `${x.product_id}:${x.brand_id}`));
  if (data.items.some((i) => !sah.has(`${i.product_id}:${i.brand_id}`))) return { error: "Ada merek yang tidak sesuai dengan produknya. Muat ulang halaman lalu coba lagi." };
  const { data: po, error } = await supabase.from("purchase_orders")
    .insert({ supplier_id: data.supplier_id, tgl: data.tgl, tgl_perkiraan_tiba: data.tgl_perkiraan_tiba, catatan: data.catatan ?? null })
    .select("id").single();
  if (error || !po) return { error: "Gagal membuat PO. Coba lagi." };
  const { data: items, error: e2 } = await supabase.from("purchase_order_items")
    .insert(data.items.map((i) => ({ po_id: po.id, product_id: i.product_id, brand_id: i.brand_id, qty_pesan_dasar: i.qty }))).select("id, product_id, brand_id");
  if (e2 || !items) {
    await supabase.from("purchase_orders").update({ status: "batal" }).eq("id", po.id);
    return { error: "Gagal menyimpan item PO. PO dibatalkan, coba lagi." };
  }
  for (const it of data.items) {
    if (it.harga == null) continue;
    const baris = items.find((x) => x.product_id === it.product_id && x.brand_id === it.brand_id);
    if (baris) await supabase.rpc("set_cost", { p_ref_type: "po_item", p_ref_id: baris.id, p_harga: it.harga });
  }
  revalidatePath("/pembelian");
  return { id: po.id };
}

/** Buat PO (draft) dari formulir. */
export async function buatPO(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const p = skemaPO.safeParse(bacaPayload(form));
  if (!p.success) return { errors: galatJalur(p.error), error: "Ada isian yang perlu diperbaiki." };
  const r = await simpanPO({ ...p.data, catatan: p.data.catatan ?? null });
  if ("error" in r) return { error: r.error };
  redirect(`/pembelian/po/${r.id}`);
}

/** Buat PO draft dari saran restok (satu pemasok). Harga memakai harga pembelian terakhir bila ada. */
export async function buatPODariSaran(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const bawah = bacaPayload(form) as { items?: unknown } | null;
  const supplier = z.string().uuid().safeParse(form.get("supplier_id"));
  if (!supplier.success) return { error: "Pilih pemasok dulu." };
  const items = skemaPO.shape.items.safeParse(bawah?.items);
  if (!items.success) return { error: items.error.issues[0]?.message === "Pilih merek" ? "Ada produk yang belum punya merek aktif. Lengkapi merek produknya dulu." : (items.error.issues[0]?.message ?? "Data tidak valid.") };
  const p = { data: { supplier_id: supplier.data, items: items.data } };
  const hari = await hariIniUsaha();
  const r = await simpanPO({ supplier_id: p.data.supplier_id, tgl: hari, tgl_perkiraan_tiba: null, catatan: "Restok otomatis dari saran stok minimum", items: p.data.items });
  if ("error" in r) return { error: r.error };
  redirect(`/pembelian/po/${r.id}`);
}

/** "Pesan lagi": salin PO (pemasok, barang, jumlah, harga) menjadi PO draft baru. */
export async function salinPO(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { data: po } = await supabase.from("purchase_orders").select("supplier_id, catatan, purchase_order_items(id, product_id, brand_id, qty_pesan_dasar, products(aktif), brands(aktif))").eq("id", id.data).maybeSingle();
  if (!po) return { error: "PO tidak ditemukan." };
  const aktif = po.purchase_order_items.filter((i) => i.products?.aktif !== false && i.brands?.aktif !== false);
  if (!aktif.length) return { error: "Semua produk atau merek di PO ini sudah tidak aktif." };
  const { data: harga } = await supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "po_item").in("ref_id", aktif.map((i) => i.id));
  const peta = new Map((harga ?? []).map((h) => [h.ref_id, h.harga_per_unit]));
  const hari = await hariIniUsaha();
  const r = await simpanPO({ supplier_id: po.supplier_id, tgl: hari, tgl_perkiraan_tiba: null, catatan: po.catatan, items: aktif.map((i) => ({ product_id: i.product_id, brand_id: i.brand_id, qty: i.qty_pesan_dasar, harga: peta.get(i.id) ?? null })) });
  if ("error" in r) return { error: r.error };
  redirect(`/pembelian/po/${r.id}`);
}

export async function pesanPO(_prev: Status, form: FormData): Promise<Status> {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("place_purchase_order", { p_po: id.data });
  if (error) return { error: sebagaiGalat(error, "Gagal memesan PO.") };
  revalidatePath(`/pembelian/po/${id.data}`);
  return { ok: true };
}

export async function simpanHargaPO(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("item_id"));
  const po = z.string().uuid().safeParse(form.get("po_id"));
  const harga = z.coerce.number().int().min(0).max(1_000_000_000).safeParse(form.get("harga"));
  if (!id.success || !po.success) return { error: "Data tidak valid." };
  if (!harga.success) return { errors: { harga: "Harga harus angka bulat, minimal 0" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_cost", { p_ref_type: "po_item", p_ref_id: id.data, p_harga: harga.data });
  if (error) return { error: sebagaiGalat(error, "Gagal menyimpan harga.") };
  revalidatePath(`/pembelian/po/${po.data}`);
  return { ok: true };
}

export async function batalkanPO(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { data: ada } = await supabase.from("goods_receipts").select("id").eq("po_id", id.data).neq("status", "batal").limit(1);
  if (ada?.length) return { error: "PO ini sudah punya penerimaan barang. Batalkan penerimaannya lebih dulu." };
  const { error } = await supabase.from("purchase_orders").update({ status: "batal" }).eq("id", id.data).in("status", ["draft", "dipesan"]);
  if (error) return { error: "Gagal membatalkan PO." };
  revalidatePath("/pembelian");
  redirect("/pembelian");
}

/** Simpan penerimaan sebagai draft; konfirmasi (yang membuat batch dan mutasi stok) dilakukan terpisah di halaman detail. */
export async function buatPenerimaan(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "gudang");
  if ("error" in izin) return { error: izin.error };
  const p = skemaPenerimaan.safeParse(bacaPayload(form));
  if (!p.success) return { errors: galatJalur(p.error), error: "Ada isian yang perlu diperbaiki." };
  const supabase = await createClient();
  const { data: produk } = await supabase.from("products").select("id, tracking, nama").in("id", p.data.items.map((i) => i.product_id));
  const peta = new Map((produk ?? []).map((x) => [x.id, x]));
  const { data: pasangan } = await supabase.from("product_brands").select("product_id, brand_id").in("product_id", p.data.items.map((i) => i.product_id));
  const sah = new Set((pasangan ?? []).map((x) => `${x.product_id}:${x.brand_id}`));

  const errors: Record<string, string> = {};
  const baris = p.data.items.map((it, i) => {
    const pr = peta.get(it.product_id);
    if (!pr) { errors[`items.${i}.product_id`] = "Produk tidak ditemukan"; return null; }
    if (!sah.has(`${it.product_id}:${it.brand_id}`)) { errors[`items.${i}.brand_id`] = "Merek tidak sesuai dengan produk ini"; return null; }
    const b = periksaBeratItem(pr.tracking, it);
    if (b.galat) errors[`items.${i}.${it.berat_mode === "total" ? "berat_total_text" : "berat_text"}`] = b.galat;
    return { it, gram: b.gram, rata: b.rata };
  });
  if (Object.keys(errors).length) return { errors, error: "Ada isian yang perlu diperbaiki." };

  const { data: gr, error } = await supabase.from("goods_receipts")
    .insert({ po_id: p.data.po_id ?? null, supplier_id: p.data.supplier_id, tgl: p.data.tgl, no_surat_jalan_pemasok: p.data.no_surat_jalan_pemasok ?? null, catatan: p.data.catatan ?? null })
    .select("id").single();
  if (error || !gr) return { error: "Gagal menyimpan penerimaan. Coba lagi." };

  const { data: tersimpan, error: e2 } = await supabase.from("goods_receipt_items").insert(
    baris.map((b) => ({
      receipt_id: gr.id, po_item_id: b!.it.po_item_id ?? null, product_id: b!.it.product_id, brand_id: b!.it.brand_id, nomor_batch: b!.it.nomor_batch,
      tgl_produksi: b!.it.tgl_produksi, tgl_kedaluwarsa: b!.it.tgl_kedaluwarsa, suhu_terima_c: b!.it.suhu_terima_c,
      kondisi_kemasan: b!.it.kondisi_kemasan, location_id: b!.it.location_id, qty_diterima_dasar: b!.it.qty_diterima_dasar,
      qty_ditolak_dasar: b!.it.qty_ditolak_dasar, berat_karton_gram: b!.gram, berat_rata: b!.rata, catatan: b!.it.catatan ?? null,
    })),
  ).select("id");
  if (e2 || !tersimpan) {
    await supabase.from("goods_receipts").update({ status: "batal", batal_alasan: "Gagal menyimpan item" }).eq("id", gr.id);
    return { error: "Gagal menyimpan barang yang diterima. Penerimaan dibatalkan, coba lagi." };
  }
  if (izin.sesi.peran === "owner" || izin.sesi.peran === "admin") {
    for (let i = 0; i < baris.length; i++) {
      const h = baris[i]!.it.harga;
      if (h != null && tersimpan[i]) await supabase.rpc("set_cost", { p_ref_type: "receipt_item", p_ref_id: tersimpan[i]!.id, p_harga: h });
    }
    if (p.data.ongkos > 0) await supabase.rpc("set_cost", { p_ref_type: "receipt", p_ref_id: gr.id, p_harga: 0, p_biaya_angkut: p.data.ongkos });
  }
  revalidatePath("/pembelian");
  if (teks(form, "langsung") === "1") {
    const { error: eK } = await supabase.rpc("confirm_goods_receipt", { p_receipt_id: gr.id });
    revalidatePath("/stok");
    if (eK) redirect(`/pembelian/penerimaan/${gr.id}?info=${encodeURIComponent(sebagaiGalat(eK, "Draft tersimpan, tetapi belum bisa dikonfirmasi."))}`);
    redirect(`/pembelian/penerimaan/${gr.id}?info=${encodeURIComponent("Penerimaan dikonfirmasi. Stok sudah bertambah.")}`);
  }
  redirect(`/pembelian/penerimaan/${gr.id}`);
}

export async function konfirmasiPenerimaan(_prev: Status, form: FormData): Promise<Status> {
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_goods_receipt", { p_receipt_id: id.data });
  if (error) return { error: sebagaiGalat(error, "Gagal mengonfirmasi penerimaan.") };
  revalidatePath(`/pembelian/penerimaan/${id.data}`);
  revalidatePath("/stok");
  return { ok: true };
}

export async function simpanHargaPenerimaan(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  const rid = z.string().uuid().safeParse(form.get("receipt_id"));
  const harga = z.coerce.number().int().min(0).max(1_000_000_000).safeParse(form.get("harga"));
  const ongkos = z.coerce.number().int().min(0).max(1_000_000_000).safeParse(form.get("ongkos") || 0);
  if (!rid.success) return { error: "Data tidak valid." };
  if (!ongkos.success) return { errors: { ongkos: "Ongkos harus angka bulat, minimal 0" } };
  const supabase = await createClient();
  const itemId = z.string().uuid().safeParse(form.get("item_id"));
  if (itemId.success) {
    if (!harga.success) return { errors: { harga: "Harga harus angka bulat, minimal 0" } };
    const { error } = await supabase.rpc("set_cost", { p_ref_type: "receipt_item", p_ref_id: itemId.data, p_harga: harga.data });
    if (error) return { error: sebagaiGalat(error, "Gagal menyimpan harga.") };
  } else {
    const { error } = await supabase.rpc("set_cost", { p_ref_type: "receipt", p_ref_id: rid.data, p_harga: 0, p_biaya_angkut: ongkos.data });
    if (error) return { error: sebagaiGalat(error, "Gagal menyimpan ongkos.") };
  }
  revalidatePath(`/pembelian/penerimaan/${rid.data}`);
  return { ok: true };
}

export async function batalkanPenerimaan(_prev: Status, form: FormData): Promise<Status> {
  const izin = await izinkan("owner", "admin", "gudang");
  if ("error" in izin) return { error: izin.error };
  const id = z.string().uuid().safeParse(form.get("id"));
  const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300).safeParse(form.get("alasan"));
  if (!id.success) return { error: "Data tidak valid." };
  if (!alasan.success) return { errors: { alasan: alasan.error.issues[0]?.message ?? "Alasan wajib diisi" } };
  const supabase = await createClient();
  const { data: gr } = await supabase.from("goods_receipts").select("status").eq("id", id.data).maybeSingle();
  if (!gr) return { error: "Penerimaan tidak ditemukan." };
  if (gr.status === "draft") {
    const { error } = await supabase.from("goods_receipts").update({ status: "batal", batal_alasan: alasan.data, batal_at: new Date().toISOString() }).eq("id", id.data);
    if (error) return { error: "Gagal membatalkan draft." };
  } else {
    if (izin.sesi.peran === "gudang") return { error: "Hanya owner atau admin yang boleh membatalkan penerimaan yang sudah dikonfirmasi." };
    const { error } = await supabase.rpc("cancel_document", { p_type: "penerimaan", p_id: id.data, p_alasan: alasan.data });
    if (error) return { error: sebagaiGalat(error, "Gagal membatalkan penerimaan.") };
  }
  revalidatePath(`/pembelian/penerimaan/${id.data}`);
  revalidatePath("/stok");
  return { ok: true };
}

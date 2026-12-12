import { z } from "zod";
import { bacaBeratKg } from "@/lib/format/berat";

const uuid = (pesan: string) => z.string().uuid(pesan);
const angkaBulat = (label: string, min: number, maks = 1_000_000) =>
  z.coerce.number({ error: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`).min(min, `${label} minimal ${min}`).max(maks, `${label} terlalu besar`);
const teksOpsi = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter`).transform((v) => (v === "" ? null : v)).nullish();

export const skemaItemOrder = z.object({
  product_id: uuid("Pilih produk"),
  brand_id: uuid("Pilih merek"),
  qty: angkaBulat("Jumlah", 1),
  berat_kg_text: z.string().max(20).default(""),
});

export const skemaOrder = z.object({
  customer_id: uuid("Pilih pelanggan"),
  tgl: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  catatan: teksOpsi(500),
  items: z.array(skemaItemOrder).min(1, "Tambahkan minimal satu produk").max(100, "Maksimal 100 baris"),
}).superRefine((v, ctx) => {
  const lihat = new Set<string>();
  v.items.forEach((it, i) => {
    const kunci = `${it.product_id}:${it.brand_id}`;
    if (lihat.has(kunci)) ctx.addIssue({ code: "custom", path: ["items", i, "brand_id"], message: "Produk dan merek ini sudah ada di daftar" });
    lihat.add(kunci);
  });
});
export type InputOrder = z.infer<typeof skemaOrder>;

/** Perkiraan berat total (kg) -> gram, atau null bila kosong. */
export function perkiraanBeratGram(teks: string): { gram: number | null; galat: string | null } {
  if (teks.trim() === "") return { gram: null, galat: null };
  const b = bacaBeratKg(teks);
  if (b.galat) return { gram: null, galat: b.galat };
  if (b.gram.length !== 1) return { gram: null, galat: "Isi satu angka berat total, contoh 25,5" };
  return { gram: b.gram[0]!, galat: null };
}

export const skemaPick = z.object({
  order_item_id: uuid("Baris order tidak valid"),
  batch_id: uuid("Pilih batch"),
  location_id: z.string().uuid().nullish(),
  carton_id: z.string().uuid().nullish(),
  qty_dasar: z.coerce.number().int().min(1, "Jumlah minimal 1").max(1_000_000),
  berat_text: z.string().max(20).default(""),
  alasan_ganti_batch: z.string().trim().max(300).default(""),
});
/** Stok lama yang belum terdata: dipakai menutup kekurangan stok tercatat saat picking. */
export const skemaStokLama = z.object({
  order_item_id: uuid("Baris order tidak valid"),
  jumlah: z.coerce.number({ error: "Jumlah harus berupa angka" }).int("Jumlah harus bilangan bulat").min(1, "Jumlah minimal 1").max(10_000, "Jumlah terlalu besar"),
  berat_text: z.string().max(20).default(""),
  tgl_kedaluwarsa: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Tanggal tidak valid").default(""),
  alasan: z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300),
});
export const skemaPicking = z.object({
  order_id: uuid("Order tidak valid"),
  picks: z.array(skemaPick).max(500).default([]),
  lama: z.array(skemaStokLama).max(100).default([]),
}).refine((v) => v.picks.length + v.lama.length > 0, { message: "Belum ada barang yang dipilih", path: ["picks"] });

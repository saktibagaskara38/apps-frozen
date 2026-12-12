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
  /** Harga jual lain per satuan harga (Rp). Kosong = pakai harga standar. */
  harga_ubah: z.preprocess((v) => (v === "" || v == null ? null : v), angkaBulat("Harga", 0, 1_000_000_000).nullable()).default(null),
  alasan_harga: z.string().trim().max(300, "Alasan maksimal 300 karakter").default(""),
}).superRefine((v, ctx) => {
  if (v.harga_ubah != null && v.alasan_harga.length < 3) ctx.addIssue({ code: "custom", path: ["alasan_harga"], message: "Alasan ubah harga wajib diisi (minimal 3 karakter)" });
});

export const skemaOrder = z.object({
  customer_id: uuid("Pilih pelanggan"),
  site_id: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid("Proyek tidak valid").nullable()),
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

export const skemaBelumTercatat = z.object({
  alasan: z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300, "Alasan maksimal 300 karakter"),
  tgl_kedaluwarsa: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid").or(z.literal("")).default(""),
});
export const skemaTerima = z.object({
  supplier_id: uuid("Pilih pemasok"),
  harga_beli: angkaBulat("Harga beli", 1, 1_000_000_000),
  tgl_kedaluwarsa: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Isi tanggal kedaluwarsa"),
  nomor_batch: z.string().trim().max(40, "Nomor batch maksimal 40 karakter").default(""),
});
export const skemaPick = z.object({
  order_item_id: uuid("Baris order tidak valid"),
  batch_id: z.string().uuid("Pilih batch").nullish(),
  belum_tercatat: skemaBelumTercatat.nullish(),
  terima: skemaTerima.nullish(),
  location_id: z.string().uuid().nullish(),
  carton_id: z.string().uuid().nullish(),
  qty_dasar: z.coerce.number().int().min(1, "Jumlah minimal 1").max(1_000_000),
  berat_text: z.string().max(20).default(""),
  alasan_ganti_batch: z.string().trim().max(300).default(""),
}).refine((p) => p.batch_id || p.belum_tercatat || p.terima, { path: ["batch_id"], message: "Pilih batch, stok belum tercatat, atau terima dari pemasok" })
  .refine((p) => !(p.belum_tercatat && p.terima), { path: ["terima"], message: "Pilih salah satu sumber barang" });
export const skemaPicking = z.object({
  order_id: uuid("Order tidak valid"),
  picks: z.array(skemaPick).min(1, "Belum ada barang yang dipilih").max(500),
});

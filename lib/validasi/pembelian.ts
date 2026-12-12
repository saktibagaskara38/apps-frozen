import { z } from "zod";
import { bacaBeratKg, bagiBeratTotal } from "@/lib/format/berat";

const uuid = (pesan: string) => z.string().uuid(pesan);
const tanggal = (pesan: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, pesan);
const tanggalOpsi = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid").nullable());
const angkaBulat = (label: string, min: number, maks = 1_000_000) =>
  z.coerce.number({ error: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`).min(min, `${label} minimal ${min}`).max(maks, `${label} terlalu besar`);
const rupiahOpsi = z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number({ error: "Harga harus berupa angka" }).int("Harga harus bilangan bulat").min(0, "Harga tidak boleh negatif").max(1_000_000_000, "Harga terlalu besar").nullable());
const teksOpsi = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter`).transform((v) => (v === "" ? null : v)).nullish();

export const skemaItemPO = z.object({
  product_id: uuid("Pilih produk"),
  brand_id: uuid("Pilih merek"),
  qty: angkaBulat("Jumlah pesanan", 1),
  harga: rupiahOpsi,
});

export const skemaPO = z.object({
  supplier_id: uuid("Pilih pemasok"),
  tgl: tanggal("Tanggal PO tidak valid"),
  tgl_perkiraan_tiba: tanggalOpsi,
  catatan: teksOpsi(500),
  items: z.array(skemaItemPO).min(1, "Tambahkan minimal satu produk").max(100, "Maksimal 100 baris"),
}).superRefine((v, ctx) => {
  const lihat = new Set<string>();
  v.items.forEach((it, i) => {
    const kunci = `${it.product_id}:${it.brand_id}`;
    if (lihat.has(kunci)) ctx.addIssue({ code: "custom", path: ["items", i, "brand_id"], message: "Produk dan merek ini sudah ada di daftar" });
    lihat.add(kunci);
  });
});

export const skemaItemPenerimaan = z.object({
  po_item_id: z.preprocess((v) => (v === "" ? null : v), uuid("PO item tidak valid").nullable()).optional(),
  product_id: uuid("Pilih produk"),
  brand_id: uuid("Pilih merek"),
  nomor_batch: z.string().trim().min(1, "Nomor batch wajib diisi").max(60, "Nomor batch maksimal 60 karakter"),
  tgl_produksi: tanggalOpsi,
  tgl_kedaluwarsa: tanggal("Tanggal kedaluwarsa wajib diisi"),
  suhu_terima_c: z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(",", ".")), z.coerce.number({ error: "Suhu harus berupa angka" }).min(-60, "Suhu minimal -60").max(40, "Suhu maksimal 40").nullable()),
  kondisi_kemasan: z.enum(["baik", "rusak"], { error: "Pilih kondisi kemasan" }),
  location_id: uuid("Pilih lokasi"),
  qty_diterima_dasar: angkaBulat("Jumlah diterima", 0),
  qty_ditolak_dasar: angkaBulat("Jumlah ditolak", 0),
  berat_text: z.string().max(5000, "Daftar berat terlalu panjang").default(""),
  berat_mode: z.enum(["satuan", "total"]).default("satuan"),
  berat_total_text: z.string().max(20, "Berat total terlalu panjang").default(""),
  harga: rupiahOpsi,
  catatan: teksOpsi(300),
}).superRefine((v, ctx) => {
  if (v.qty_ditolak_dasar > v.qty_diterima_dasar) ctx.addIssue({ code: "custom", path: ["qty_ditolak_dasar"], message: "Jumlah ditolak tidak boleh melebihi jumlah datang" });
  if (v.tgl_produksi && v.tgl_produksi > v.tgl_kedaluwarsa) ctx.addIssue({ code: "custom", path: ["tgl_kedaluwarsa"], message: "Kedaluwarsa tidak boleh sebelum tanggal produksi" });
});

export const skemaPenerimaan = z.object({
  po_id: z.preprocess((v) => (v === "" ? null : v), uuid("PO tidak valid").nullable()).optional(),
  supplier_id: uuid("Pilih pemasok"),
  tgl: tanggal("Tanggal tidak valid"),
  no_surat_jalan_pemasok: teksOpsi(60),
  catatan: teksOpsi(500),
  ongkos: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number({ error: "Ongkos harus berupa angka" }).int().min(0, "Ongkos tidak boleh negatif").max(1_000_000_000)),
  items: z.array(skemaItemPenerimaan).min(1, "Tambahkan minimal satu barang").max(100, "Maksimal 100 baris"),
});
export type InputPenerimaan = z.infer<typeof skemaPenerimaan>;

/** Periksa daftar berat terhadap jenis produk. Mengembalikan gram per karton diterima, atau pesan galat. */
export function periksaBeratItem(tracking: "fixed" | "catch_weight", it: { qty_diterima_dasar: number; qty_ditolak_dasar: number; berat_text: string; berat_mode?: "satuan" | "total"; berat_total_text?: string }):
  { gram: number[] | null; galat: string | null; rata: boolean } {
  if (tracking === "fixed") return { gram: null, galat: null, rata: false };
  const terima = it.qty_diterima_dasar - it.qty_ditolak_dasar;
  if (terima === 0) return { gram: [], galat: null, rata: false };
  if (it.berat_mode === "total") {
    const t = bagiBeratTotal(it.berat_total_text ?? "", terima);
    return t.galat ? { gram: null, galat: t.galat, rata: false } : { gram: t.gram, galat: null, rata: true };
  }
  const b = bacaBeratKg(it.berat_text);
  if (b.galat) return { gram: null, galat: b.galat, rata: false };
  if (b.gram.length !== terima) return { gram: null, galat: `Isi berat untuk ${terima} karton yang diterima (baru ${b.gram.length})`, rata: false };
  return { gram: b.gram, galat: null, rata: false };
}

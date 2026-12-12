import { z } from "zod";
import { normalisasiWa, PESAN_WA_TIDAK_VALID } from "@/lib/format/telepon";

const angka = (label: string, min = 0, maks = 1_000_000_000_000) =>
  z.coerce.number({ error: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`)
    .min(min, `${label} minimal ${min}`).max(maks, `${label} terlalu besar`);
const opsiAngka = (label: string, min: number, maks: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), angka(label, min, maks).nullable());
const teksOpsi = (maks: number, label: string) =>
  z.string().trim().max(maks, `${label} maksimal ${maks} karakter`).transform((v) => (v === "" ? null : v));
const bool = z.preprocess((v) => v === true || v === "on" || v === "1" || v === "true" || v === "ya", z.boolean());

export const skemaProduk = z
  .object({
    sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{1,29}$/, "SKU 2–30 karakter: huruf, angka, titik, garis"),
    nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(120, "Nama maksimal 120 karakter"),
    category_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid("Kategori tidak valid").nullable()),
    tracking: z.enum(["fixed", "catch_weight"], { error: "Pilih jenis pelacakan" }),
    pricing_unit: z.enum(["pack", "karton", "kg"], { error: "Pilih satuan harga" }),
    isi_per_karton: opsiAngka("Isi per karton", 1, 10000),
    shelf_life_days: opsiAngka("Umur simpan", 1, 3650),
    min_stock: angka("Stok minimum", 0, 10_000_000),
    izin_edar_bpom: teksOpsi(40, "Izin edar BPOM"),
    halal_no: teksOpsi(40, "Nomor halal"),
    stok_awal_selesai: bool,
    aktif: bool,
  })
  .superRefine((v, ctx) => {
    if (v.tracking === "catch_weight" && v.pricing_unit === "pack")
      ctx.addIssue({ code: "custom", path: ["pricing_unit"], message: "Barang berat variabel dihargai per kg atau per karton" });
    if (v.tracking === "fixed" && v.pricing_unit === "kg")
      ctx.addIssue({ code: "custom", path: ["pricing_unit"], message: "Barang berat tetap dihargai per pack atau per karton" });
    if (v.tracking === "fixed" && v.pricing_unit === "karton" && (v.isi_per_karton ?? 1) < 2)
      ctx.addIssue({ code: "custom", path: ["isi_per_karton"], message: "Isi per karton wajib diisi (minimal 2) bila dihargai per karton" });
  });
export type InputProduk = z.infer<typeof skemaProduk>;

/** Setiap produk wajib punya minimal satu merek; satu produk boleh punya beberapa. */
export const skemaMerekProduk = z.array(z.string().uuid("Merek tidak valid")).transform((a) => [...new Set(a)]).pipe(z.array(z.string()).min(1, "Pilih minimal satu merek"));

const waOpsi = z.string().trim().transform((v, ctx) => {
  if (v === "") return null;
  const n = normalisasiWa(v);
  if (!n) { ctx.addIssue({ code: "custom", message: PESAN_WA_TIDAK_VALID }); return z.NEVER; }
  return n;
});

export const skemaPelanggan = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(120, "Nama maksimal 120 karakter"),
  tipe: z.enum(["reseller", "agen", "restoran", "kafe", "toko", "katering", "lainnya"], { error: "Pilih tipe pelanggan" }),
  price_list_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid("Daftar harga tidak valid").nullable()),
  sales_user_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid("Sales tidak valid").nullable()),
  limit_kredit: angka("Limit kredit"),
  tempo_hari: angka("Tempo", 0, 365),
  alamat: teksOpsi(300, "Alamat"),
  telp: teksOpsi(30, "Telepon"),
  wa_nomor: waOpsi,
  boleh_diingatkan: bool,
  aktif: bool,
});
export type InputPelanggan = z.infer<typeof skemaPelanggan>;

export const skemaProyek = z.object({
  nama: z.string().trim().min(2, "Nama proyek minimal 2 karakter").max(80, "Nama proyek maksimal 80 karakter"),
  alamat: teksOpsi(300, "Alamat"),
});
export type InputProyek = z.infer<typeof skemaProyek>;

export const skemaPemasok = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(120, "Nama maksimal 120 karakter"),
  kontak: teksOpsi(80, "Kontak"), telp: teksOpsi(30, "Telepon"), alamat: teksOpsi(300, "Alamat"), aktif: bool,
});

export const skemaGudang = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  alamat: teksOpsi(300, "Alamat"), aktif: bool,
});

export const skemaLokasi = z.object({
  warehouse_id: z.string().uuid("Gudang tidak valid"),
  kode: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{0,19}$/, "Kode 1–20 karakter: huruf, angka, titik, garis"),
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  tipe: z.enum(["normal", "karantina"], { error: "Pilih tipe lokasi" }),
  aktif: bool,
});

export const skemaNama = z.object({ nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(60, "Nama maksimal 60 karakter"), aktif: bool });

export const skemaHarga = z.coerce.number({ error: "Harga harus berupa angka" }).int("Harga harus bilangan bulat").min(0, "Harga tidak boleh negatif").max(1_000_000_000, "Harga terlalu besar");

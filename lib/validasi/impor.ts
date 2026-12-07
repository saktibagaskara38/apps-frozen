import { skemaPelanggan, skemaProduk } from "./master";

export const MAKS_BARIS_IMPOR = 500;
export type BarisCsv = { no: number; nilai: Record<string, string> };
export type HasilBaris = { no: number; ok: boolean; pesan: string };

export const TEMPLAT_PRODUK = {
  kolom: ["sku", "nama", "kategori", "tracking", "satuan_harga", "isi_per_karton", "umur_simpan_hari", "stok_minimum", "izin_edar_bpom", "nomor_halal", "aktif"],
  contoh: [
    ["NGT-500", "Nugget Ayam 500 g", "Nugget", "tetap", "karton", "20", "365", "40", "", "", "ya"],
    ["AYM-BRK", "Ayam Potong Beku", "Ayam", "variabel", "kg", "", "180", "5", "", "", "ya"],
  ],
};
export const TEMPLAT_PELANGGAN = {
  kolom: ["nama", "tipe", "daftar_harga", "limit_kredit", "tempo_hari", "alamat", "telp", "wa_nomor"],
  contoh: [["Toko Maju Jaya", "toko", "Eceran", "5000000", "14", "Jl. Contoh No. 1", "", "081234567890"]],
};

const tracking = (v: string) => (/^(variabel|catch_weight|berat variabel)$/i.test(v) ? "catch_weight" : /^(tetap|fixed|berat tetap|)$/i.test(v) ? "fixed" : v);
const ya = (v: string, bawaan: boolean) => (v === "" ? bawaan : /^(ya|y|1|true|aktif)$/i.test(v));

export function periksaProduk(n: Record<string, string>, kategori: Map<string, string>) {
  const namaKat = (n.kategori ?? "").trim();
  const catId = namaKat ? kategori.get(namaKat.toLowerCase()) : null;
  if (namaKat && !catId) return { error: `Kategori "${namaKat}" belum ada. Tambahkan dulu di Kategori produk.` } as const;
  const p = skemaProduk.safeParse({
    sku: n.sku ?? "", nama: n.nama ?? "", category_id: catId ?? "", tracking: tracking((n.tracking ?? "").trim()),
    pricing_unit: (n.satuan_harga ?? "").trim().toLowerCase() || "pack", isi_per_karton: n.isi_per_karton ?? "",
    shelf_life_days: n.umur_simpan_hari ?? "", min_stock: n.stok_minimum || "0", izin_edar_bpom: n.izin_edar_bpom ?? "",
    halal_no: n.nomor_halal ?? "", aktif: ya(n.aktif ?? "", true),
  });
  return p.success ? { data: p.data } as const : { error: p.error.issues[0]?.message ?? "Baris tidak valid" } as const;
}

export function periksaPelanggan(n: Record<string, string>, daftarHarga: Map<string, string>) {
  const namaDh = (n.daftar_harga ?? "").trim();
  const dhId = namaDh ? daftarHarga.get(namaDh.toLowerCase()) : null;
  if (namaDh && !dhId) return { error: `Daftar harga "${namaDh}" belum ada.` } as const;
  const p = skemaPelanggan.safeParse({
    nama: n.nama ?? "", tipe: (n.tipe ?? "").trim().toLowerCase() || "toko", price_list_id: dhId ?? "", sales_user_id: "",
    limit_kredit: n.limit_kredit || "0", tempo_hari: n.tempo_hari || "0", alamat: n.alamat ?? "", telp: n.telp ?? "",
    wa_nomor: n.wa_nomor ?? "", boleh_diingatkan: true, aktif: true,
  });
  return p.success ? { data: p.data } as const : { error: p.error.issues[0]?.message ?? "Baris tidak valid" } as const;
}

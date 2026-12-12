import { z } from "zod";

const bulat = (label: string, min: number, maks: number) =>
  z.coerce.number({ error: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`)
    .min(min, `${label} minimal ${min}`).max(maks, `${label} maksimal ${maks}`);

export const skemaPengaturan = z
  .object({
    nama_usaha: z.string().trim().min(2, "Nama usaha minimal 2 karakter").max(80, "Nama usaha maksimal 80 karakter"),
    alamat: z.string().trim().max(300, "Alamat maksimal 300 karakter"),
    telp: z.string().trim().max(30, "Telepon maksimal 30 karakter"),
    is_pkp: z.boolean(),
    npwp: z.string().trim().max(30, "NPWP maksimal 30 karakter"),
    tarif_ppn_persen: bulat("Tarif PPN", 0, 100),
    dpp_faktor_pembilang: bulat("Pembilang DPP", 1, 1000),
    dpp_faktor_penyebut: bulat("Penyebut DPP", 1, 1000),
    tarif_pph_final_permil: bulat("Tarif PPh final", 0, 1000),
    timezone: z.enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"], { error: "Zona waktu tidak dikenal" }),
    ambang_umur_kuning_hari: bulat("Ambang kuning", 1, 3650),
    ambang_umur_merah_hari: bulat("Ambang merah", 0, 3650),
    ambang_tunggakan_hari: bulat("Ambang tunggakan", 0, 3650),
    batas_diskon_persen: bulat("Batas diskon", 0, 100),
    batas_stok_belum_tercatat_rp: bulat("Batas stok belum tercatat", 0, 1_000_000_000_000),
    stok_belum_tercatat_sampai: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid").or(z.literal("")).transform((v) => (v === "" ? null : v)),
    suhu_maks_terima_c: z.coerce.number({ error: "Suhu harus berupa angka" }).min(-60, "Suhu minimal -60").max(10, "Suhu maksimal 10"),
    info_pembayaran: z.string().trim().max(500, "Info pembayaran maksimal 500 karakter"),
    prefix_po: prefix(), prefix_penerimaan: prefix(), prefix_order: prefix(), prefix_surat_jalan: prefix(),
    prefix_faktur: prefix(), prefix_pembayaran: prefix(), prefix_credit_note: prefix(),
  })
  .refine((v) => v.ambang_umur_merah_hari <= v.ambang_umur_kuning_hari, {
    path: ["ambang_umur_merah_hari"],
    message: "Ambang merah tidak boleh melebihi ambang kuning",
  });

function prefix() {
  return z.string().trim().toUpperCase().regex(/^[A-Z]{1,6}$/, "Awalan 1–6 huruf kapital");
}

export type Pengaturan = z.infer<typeof skemaPengaturan>;

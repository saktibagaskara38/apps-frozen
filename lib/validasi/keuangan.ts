import { z } from "zod";
import { bacaBeratKg } from "@/lib/format/berat";
import { variabelTakDikenal } from "@/lib/pengingat/templat";

const uuid = (pesan: string) => z.string().uuid(pesan);
const rupiah = (label: string) => z.coerce.number({ error: `${label} harus berupa angka` }).int(`${label} harus bilangan bulat`).min(1, `${label} minimal Rp1`).max(10_000_000_000, `${label} terlalu besar`);
const teksOpsi = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter`).transform((v) => (v === "" ? null : v)).nullish();

export const skemaPembayaran = z.object({
  customer_id: uuid("Pelanggan tidak valid"),
  tgl: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  metode: z.enum(["tunai", "transfer"], { error: "Pilih metode pembayaran" }),
  jumlah: rupiah("Jumlah pembayaran"),
  catatan: teksOpsi(300),
  alokasi: z.array(z.object({ invoice_id: uuid("Faktur tidak valid"), jumlah: z.coerce.number().int().min(0).max(10_000_000_000) })).max(200),
}).superRefine((v, ctx) => {
  const total = v.alokasi.reduce((a, x) => a + x.jumlah, 0);
  if (total > v.jumlah) ctx.addIssue({ code: "custom", path: ["jumlah"], message: `Alokasi ke faktur (${total}) melebihi jumlah pembayaran` });
});

export const skemaRetur = z.object({
  invoice_id: uuid("Faktur tidak valid"),
  alasan: z.enum(["rusak", "mencair", "salah_kirim", "kedaluwarsa"], { error: "Pilih alasan retur" }),
  catatan: teksOpsi(300),
  items: z.array(z.object({
    invoice_item_id: uuid("Barang tidak valid"),
    qty: z.coerce.number({ error: "Jumlah harus angka" }).int("Jumlah harus bilangan bulat").min(0).max(1_000_000),
    berat_text: z.string().max(20).default(""),
    nasib: z.enum(["kembali_stok", "karantina", "dibuang"], { error: "Pilih nasib barang" }),
  })).max(200),
});

/** Berat retur (kg) -> gram; kosong = null (server menghitung proporsional). */
export function beratReturGram(teks: string): { gram: number | null; galat: string | null } {
  if (teks.trim() === "") return { gram: null, galat: null };
  const b = bacaBeratKg(teks);
  if (b.galat || b.gram.length !== 1) return { gram: null, galat: b.galat ?? "Isi satu angka berat" };
  return { gram: b.gram[0]!, galat: null };
}

export const skemaTemplat = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  kode: z.string().trim().min(2, "Kode minimal 2 karakter").max(40).regex(/^[a-z0-9_]+$/, "Kode hanya huruf kecil, angka, dan garis bawah"),
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  isi: z.string().trim().min(10, "Isi pesan minimal 10 karakter").max(1200, "Isi pesan maksimal 1200 karakter"),
  aktif: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  urutan: z.coerce.number().int().min(0).max(1000).default(0),
}).superRefine((v, ctx) => {
  const x = variabelTakDikenal(v.isi);
  if (x.length) ctx.addIssue({ code: "custom", path: ["isi"], message: `Variabel tidak dikenal: ${x.map((k) => `{${k}}`).join(", ")}` });
});

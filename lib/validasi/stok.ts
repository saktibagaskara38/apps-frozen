import { z } from "zod";

const uuid = z.string().uuid("Data tidak valid");
const alasan = z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300, "Alasan maksimal 300 karakter");
const idKarton = z.array(z.string().uuid()).max(500);

export const skemaPindah = z.object({
  batch_id: uuid, from: uuid, to: z.string().uuid("Pilih lokasi tujuan"),
  qty: z.coerce.number({ error: "Jumlah harus berupa angka" }).int("Jumlah harus bilangan bulat").min(1, "Jumlah minimal 1"),
  carton_ids: idKarton, catatan: z.string().trim().max(300).optional().transform((v) => v || null),
}).refine((v) => v.from !== v.to, { path: ["to"], message: "Lokasi tujuan harus berbeda dari lokasi asal" });

export const skemaKoreksi = z.object({
  batch_id: uuid, location_id: uuid,
  jenis: z.enum(["buang", "opname"], { error: "Pilih jenis tindakan" }),
  qty: z.coerce.number({ error: "Jumlah harus berupa angka" }).int("Jumlah harus bilangan bulat").min(0, "Jumlah tidak boleh negatif"),
  carton_ids: idKarton, alasan,
});

import { z } from "zod";

export const SANDI_MIN = 10;

export const skemaSandiBaru = z
  .object({
    sandi: z
      .string()
      .min(SANDI_MIN, `Kata sandi minimal ${SANDI_MIN} karakter`)
      .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), "Kata sandi harus memuat huruf dan angka"),
    ulangi: z.string(),
  })
  .refine((v) => v.sandi === v.ulangi, { message: "Pengulangan kata sandi tidak sama", path: ["ulangi"] });

export const skemaMasuk = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  sandi: z.string().min(1, "Kata sandi wajib diisi"),
});

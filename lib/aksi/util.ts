import type { ZodError } from "zod";
import { ambilSesi, type Sesi } from "@/lib/auth/sesi";
import type { Peran } from "@/lib/auth/peran";

export type Status = { ok?: boolean; error?: string; errors?: Record<string, string> };

export function galatDari(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) out[String(i.path[0] ?? "_")] ??= i.message;
  return out;
}

/** Sesi bila peran diizinkan, kalau tidak pesan galat. Server tetap menolak walau tombol disembunyikan. */
/** Seperti galatDari, tetapi menyimpan jalur lengkap, mis. "items.0.qty", untuk formulir berbaris. */
export function galatJalur(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) out[i.path.join(".") || "_"] ??= i.message;
  return out;
}

export async function izinkan(...peran: Peran[]): Promise<{ sesi: Sesi } | { error: string }> {
  const sesi = await ambilSesi();
  if (!peran.includes(sesi.peran)) return { error: "Anda tidak punya hak untuk tindakan ini." };
  return { sesi };
}

export function pesanDb(e: { code?: string; message?: string }, bawaan = "Gagal menyimpan. Coba lagi."): string {
  if (e.code === "23505") return "Data dengan nilai yang sama sudah ada.";
  if (e.code === "42501") return "Anda tidak punya hak untuk tindakan ini.";
  if (e.code === "23503") return "Data ini masih dipakai di data lain.";
  if (e.code === "23514") return "Ada isian yang tidak memenuhi aturan data.";
  return bawaan;
}

export const teks = (f: FormData, k: string) => String(f.get(k) ?? "");
export const kosongKeNull = (s: string) => (s.trim() === "" ? null : s.trim());

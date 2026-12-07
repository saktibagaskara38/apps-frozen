"use server";

import { revalidatePath } from "next/cache";
import { izinkan } from "@/lib/aksi/util";
import { createClient } from "@/lib/supabase/server";
import { MAKS_BARIS_IMPOR, periksaPelanggan, type BarisCsv, type HasilBaris } from "@/lib/validasi/impor";

export type HasilImpor = { error?: string; hasil?: HasilBaris[]; tersimpan?: number };

export async function imporPelanggan(baris: BarisCsv[], simpan: boolean): Promise<HasilImpor> {
  const izin = await izinkan("owner", "admin");
  if ("error" in izin) return { error: izin.error };
  if (!Array.isArray(baris) || baris.length === 0) return { error: "Berkas tidak berisi baris data." };
  if (baris.length > MAKS_BARIS_IMPOR) return { error: `Maksimal ${MAKS_BARIS_IMPOR} baris per impor.` };
  const supabase = await createClient();
  const [{ data: dh }, { data: ada }] = await Promise.all([
    supabase.from("price_lists").select("id, nama"),
    supabase.from("customers").select("nama"),
  ]);
  const daftarHarga = new Map<string, string>((dh ?? []).map((d) => [d.nama.toLowerCase(), d.id]));
  const namaAda = new Set((ada ?? []).map((c) => c.nama.toLowerCase()));
  const dalamBerkas = new Set<string>();
  const hasil: HasilBaris[] = [];
  const siap: Array<{ no: number; data: NonNullable<Extract<ReturnType<typeof periksaPelanggan>, { data: unknown }>["data"]> }> = [];
  for (const b of baris) {
    const r = periksaPelanggan(b.nilai, daftarHarga);
    if (r.error !== undefined || !r.data) { hasil.push({ no: b.no, ok: false, pesan: r.error ?? "Baris tidak valid" }); continue; }
    const kunci = r.data.nama.toLowerCase();
    if (namaAda.has(kunci)) { hasil.push({ no: b.no, ok: false, pesan: `Pelanggan "${r.data.nama}" sudah ada.` }); continue; }
    if (dalamBerkas.has(kunci)) { hasil.push({ no: b.no, ok: false, pesan: `Nama "${r.data.nama}" muncul dua kali di berkas.` }); continue; }
    dalamBerkas.add(kunci);
    hasil.push({ no: b.no, ok: true, pesan: "Siap diimpor" });
    siap.push({ no: b.no, data: r.data });
  }
  if (!simpan) return { hasil };
  let tersimpan = 0;
  for (const { no, data } of siap) {
    const { error } = await supabase.from("customers").insert({ ...data, created_by: izin.sesi.userId });
    const h = hasil.find((x) => x.no === no)!;
    if (error) { h.ok = false; h.pesan = "Gagal disimpan."; } else { h.pesan = "Tersimpan"; tersimpan++; }
  }
  revalidatePath("/pelanggan");
  return { hasil, tersimpan };
}

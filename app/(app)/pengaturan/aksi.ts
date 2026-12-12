"use server";

import { revalidatePath } from "next/cache";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { skemaPengaturan } from "@/lib/validasi/pengaturan";

export type StatusPengaturan = { ok?: boolean; error?: string; errors?: Record<string, string> };

const TEKS = ["nama_usaha", "alamat", "telp", "npwp", "timezone", "info_pembayaran", "prefix_po", "prefix_penerimaan", "prefix_order",
  "prefix_surat_jalan", "prefix_faktur", "prefix_pembayaran", "prefix_credit_note", "tarif_ppn_persen", "dpp_faktor_pembilang",
  "dpp_faktor_penyebut", "tarif_pph_final_permil", "ambang_umur_kuning_hari", "ambang_umur_merah_hari", "ambang_tunggakan_hari",
  "suhu_maks_terima_c", "batas_diskon_persen", "batas_stok_belum_tercatat_rp", "stok_belum_tercatat_sampai"] as const;

export async function simpanPengaturan(_prev: StatusPengaturan, form: FormData): Promise<StatusPengaturan> {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") return { error: "Hanya owner yang boleh mengubah pengaturan." };

  const mentah: Record<string, unknown> = { is_pkp: form.get("is_pkp") === "on" };
  for (const k of TEKS) mentah[k] = form.get(k) ?? "";
  const parsed = skemaPengaturan.safeParse(mentah);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { errors };
  }

  const supabase = await createClient();
  let logo_url: string | undefined;
  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(logo.type)) return { errors: { logo: "Logo harus berformat PNG, JPG, atau WebP" } };
    if (logo.size > 1024 * 1024) return { errors: { logo: "Ukuran logo maksimal 1 MB" } };
    const ext = logo.type === "image/png" ? "png" : logo.type === "image/webp" ? "webp" : "jpg";
    const path = `logo-${Date.now()}.${ext}`;
    const { error: eUnggah } = await supabase.storage.from("logo").upload(path, logo, { contentType: logo.type, upsert: false });
    if (eUnggah) return { error: "Gagal mengunggah logo. Coba lagi." };
    logo_url = supabase.storage.from("logo").getPublicUrl(path).data.publicUrl;
  }

  const { data: baris } = await supabase.from("settings").select("id").limit(1).maybeSingle();
  if (!baris) return { error: "Pengaturan awal belum ada. Hubungi pengembang." };
  const { error } = await supabase
    .from("settings")
    .update({ ...parsed.data, npwp: parsed.data.npwp || null, ...(logo_url ? { logo_url } : {}) })
    .eq("id", baris.id);
  if (error) return { error: "Gagal menyimpan pengaturan. Coba lagi." };

  revalidatePath("/", "layout");
  return { ok: true };
}

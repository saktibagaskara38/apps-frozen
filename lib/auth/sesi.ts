import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_TAMPILAN, peranEfektif } from "./tampilan";
import { adalahPeran, type Peran } from "./peran";

export type Sesi = {
  userId: string; email: string; nama: string;
  /** Peran yang dipakai aplikasi sekarang (bisa berbeda dari peran asli bila owner memakai mode "lihat sebagai"). */
  peran: Peran;
  /** Peran akun yang sebenarnya. */
  peranAsli: Peran;
  harusGantiSandi: boolean;
};

/** Sesi pengguna yang sedang masuk. Mengalihkan ke /masuk bila belum masuk atau akun dinonaktifkan. */
export const ambilSesi = cache(async (): Promise<Sesi> => {
  const supabase = await createClient();
  // Identitas dari JWT yang diverifikasi lokal; status aktif dan peran tetap dibaca dari database setiap permintaan.
  const { data: klaim } = await supabase.auth.getClaims();
  const userId = klaim?.claims?.sub;
  if (!userId) redirect("/masuk");
  const { data: profil } = await supabase
    .from("profiles")
    .select("nama, peran, aktif, harus_ganti_sandi")
    .eq("user_id", userId)
    .maybeSingle();
  if (!profil || !profil.aktif || !adalahPeran(profil.peran)) {
    await supabase.auth.signOut();
    redirect("/masuk?e=nonaktif");
  }
  const peran = peranEfektif(profil.peran, (await cookies()).get(COOKIE_TAMPILAN)?.value);
  return { userId, email: typeof klaim?.claims?.email === "string" ? klaim.claims.email : "", nama: profil.nama, peran, peranAsli: profil.peran, harusGantiSandi: profil.harus_ganti_sandi };
});

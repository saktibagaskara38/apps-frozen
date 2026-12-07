import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { adalahPeran, type Peran } from "./peran";

export type Sesi = { userId: string; email: string; nama: string; peran: Peran; harusGantiSandi: boolean };

/** Sesi pengguna yang sedang masuk. Mengalihkan ke /masuk bila belum masuk atau akun dinonaktifkan. */
export const ambilSesi = cache(async (): Promise<Sesi> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/masuk");
  const { data: profil } = await supabase
    .from("profiles")
    .select("nama, peran, aktif, harus_ganti_sandi")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!profil || !profil.aktif || !adalahPeran(profil.peran)) {
    await supabase.auth.signOut();
    redirect("/masuk?e=nonaktif");
  }
  return { userId: auth.user.id, email: auth.user.email ?? "", nama: profil.nama, peran: profil.peran, harusGantiSandi: profil.harus_ganti_sandi };
});

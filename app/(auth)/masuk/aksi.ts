"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { tujuanAman } from "@/lib/auth/tujuan";
import { catatGagal, menitTunggu, resetPercobaan, sisaPercobaan } from "@/lib/auth/batas-percobaan";
import { createClient } from "@/lib/supabase/server";
import { skemaMasuk } from "@/lib/validasi/sandi";

export type StatusMasuk = { error?: string; email?: string };

export async function masuk(_prev: StatusMasuk, form: FormData): Promise<StatusMasuk> {
  const parsed = skemaMasuk.safeParse({ email: form.get("email"), sandi: form.get("sandi") });
  const emailMentah = String(form.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Isian tidak valid", email: emailMentah };
  const { email, sandi } = parsed.data;

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  const kunci = `${email}|${ip}`;
  if (sisaPercobaan(kunci) === 0) {
    return { error: `Terlalu banyak percobaan masuk. Coba lagi sekitar ${menitTunggu(kunci)} menit lagi.`, email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: sandi });
  if (error) {
    catatGagal(kunci);
    return { error: "Email atau kata sandi salah. Periksa lagi, atau minta owner mengatur ulang kata sandi Anda.", email };
  }
  resetPercobaan(kunci);

  const { data: auth } = await supabase.auth.getUser();
  const { data: profil } = await supabase.from("profiles").select("aktif, harus_ganti_sandi").eq("user_id", auth.user?.id ?? "").maybeSingle();
  if (!profil || !profil.aktif) {
    await supabase.auth.signOut();
    return { error: "Akun Anda belum aktif atau sudah dinonaktifkan. Hubungi owner.", email };
  }
  if (profil.harus_ganti_sandi) redirect("/ganti-sandi");
  redirect(tujuanAman(form.get("lanjut")));
}

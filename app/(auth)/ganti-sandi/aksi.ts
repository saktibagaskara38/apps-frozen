"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { skemaSandiBaru } from "@/lib/validasi/sandi";

export type StatusSandi = { error?: string; errors?: Partial<Record<"sandi" | "ulangi", string>> };

export async function gantiSandi(_prev: StatusSandi, form: FormData): Promise<StatusSandi> {
  const parsed = skemaSandiBaru.safeParse({ sandi: form.get("sandi"), ulangi: form.get("ulangi") });
  if (!parsed.success) {
    const errors: StatusSandi["errors"] = {};
    for (const i of parsed.error.issues) errors[i.path[0] as "sandi" | "ulangi"] ??= i.message;
    return { errors };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/masuk");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.sandi });
  if (error) {
    return { error: error.message.toLowerCase().includes("same") ? "Kata sandi baru harus berbeda dari yang lama." : "Gagal mengganti kata sandi. Coba lagi." };
  }
  await supabase.rpc("mark_password_changed");
  redirect("/");
}

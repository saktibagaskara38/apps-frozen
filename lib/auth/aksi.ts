"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { COOKIE_TAMPILAN, bacaTampilan } from "@/lib/auth/tampilan";
import { createClient } from "@/lib/supabase/server";

export async function keluar() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/masuk");
}

/** Owner berganti tampilan ke peran lain (atau kembali ke owner bila peran kosong). Tidak mengubah akun atau data. */
export async function gantiTampilan(peran: string) {
  const sesi = await ambilSesi();
  if (sesi.peranAsli !== "owner") return;
  const store = await cookies();
  const baru = bacaTampilan(peran);
  if (baru) store.set(COOKIE_TAMPILAN, baru, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 12 });
  else store.delete(COOKIE_TAMPILAN);
  redirect("/");
}

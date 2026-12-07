"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PERAN } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";

export type StatusPengguna = {
  ok?: boolean;
  error?: string;
  errors?: Record<string, string>;
  /** Ditampilkan sekali di layar, tidak disimpan di mana pun. */
  sandiSementara?: { email: string; sandi: string };
};

const skemaBaru = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  nama: z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  peran: z.enum(PERAN, { error: "Pilih peran" }),
});

async function panggil(body: Record<string, unknown>) {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") return { error: "Hanya owner yang boleh mengelola pengguna." } as const;
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke("admin-users", { body });
  if (error) {
    let pesan = "Layanan pengguna tidak dapat dihubungi. Coba lagi.";
    try {
      const j = await (error as { context?: Response }).context?.json();
      if (j?.error) pesan = String(j.error);
    } catch { /* pakai pesan bawaan */ }
    return { error: pesan } as const;
  }
  return { data: data as { sandi_sementara?: string } } as const;
}

export async function buatPengguna(_prev: StatusPengguna, form: FormData): Promise<StatusPengguna> {
  const parsed = skemaBaru.safeParse({ email: form.get("email"), nama: form.get("nama"), peran: form.get("peran") });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { errors };
  }
  const r = await panggil({ action: "create", ...parsed.data });
  if ("error" in r) return { error: r.error };
  revalidatePath("/pengaturan/pengguna");
  return { ok: true, sandiSementara: { email: parsed.data.email, sandi: r.data.sandi_sementara ?? "" } };
}

export async function ubahPeran(_prev: StatusPengguna, form: FormData): Promise<StatusPengguna> {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") return { error: "Hanya owner yang boleh mengelola pengguna." };
  const id = z.string().uuid().safeParse(form.get("user_id"));
  const peran = z.enum(PERAN).safeParse(form.get("peran"));
  if (!id.success || !peran.success) return { error: "Data tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ peran: peran.data }).eq("user_id", id.data);
  if (error) return { error: error.message.includes("minimal satu owner") ? error.message : "Gagal mengubah peran." };
  revalidatePath("/pengaturan/pengguna");
  return { ok: true };
}

export async function ubahStatus(_prev: StatusPengguna, form: FormData): Promise<StatusPengguna> {
  const id = z.string().uuid().safeParse(form.get("user_id"));
  if (!id.success) return { error: "Data tidak valid." };
  const r = await panggil({ action: "set_active", user_id: id.data, aktif: form.get("aktif") === "1" });
  if ("error" in r) return { error: r.error };
  revalidatePath("/pengaturan/pengguna");
  return { ok: true };
}

export async function aturUlangSandi(_prev: StatusPengguna, form: FormData): Promise<StatusPengguna> {
  const id = z.string().uuid().safeParse(form.get("user_id"));
  if (!id.success) return { error: "Data tidak valid." };
  const r = await panggil({ action: "reset_password", user_id: id.data });
  if ("error" in r) return { error: r.error };
  return { ok: true, sandiSementara: { email: String(form.get("email") ?? ""), sandi: r.data.sandi_sementara ?? "" } };
}

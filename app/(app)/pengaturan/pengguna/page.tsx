import Link from "next/link";
import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { DaftarPengguna } from "./daftar-pengguna";

export const metadata = { title: "Pengguna" };

export default async function HalamanPengguna() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("user_id, nama, email, peran, aktif").order("nama");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pengguna</h1>
        <Link href="/pengaturan" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali ke pengaturan</Link>
      </div>
      <DaftarPengguna pengguna={data ?? []} saya={sesi.userId} />
    </div>
  );
}

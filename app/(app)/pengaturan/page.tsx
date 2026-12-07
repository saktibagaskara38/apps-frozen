import Link from "next/link";
import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormPengaturan } from "./form-pengaturan";

export const metadata = { title: "Pengaturan" };

export default async function HalamanPengaturan() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("*").maybeSingle();
  if (!data) return <p>Pengaturan awal belum ada.</p>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pengaturan</h1>
        <Link href="/pengaturan/pengguna" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kelola pengguna</Link>
        <Link href="/pengaturan/templat" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Templat pesan</Link>
      </div>
      <FormPengaturan awal={data} />
    </div>
  );
}

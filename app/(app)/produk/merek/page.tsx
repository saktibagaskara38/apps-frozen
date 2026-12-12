import Link from "next/link";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { KelolaMerek } from "./kelola";

export const metadata = { title: "Merek produk" };

export default async function Merek() {
  const sesi = await ambilSesi();
  const supabase = await createClient();
  const { data } = await supabase.from("brands").select("id, nama, aktif").order("nama");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Merek produk</h1>
        <Link href="/produk" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali ke produk</Link>
      </div>
      <KelolaMerek daftar={data ?? []} bolehUbah={sesi.peran === "owner" || sesi.peran === "admin"} />
    </div>
  );
}

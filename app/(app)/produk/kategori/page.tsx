import Link from "next/link";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { KelolaKategori } from "./kelola";

export const metadata = { title: "Kategori produk" };

export default async function Kategori() {
  const sesi = await ambilSesi();
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, nama, aktif").order("nama");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Kategori produk</h1>
        <Link href="/produk" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali ke produk</Link>
      </div>
      <KelolaKategori daftar={data ?? []} bolehUbah={sesi.peran === "owner" || sesi.peran === "admin"} />
    </div>
  );
}

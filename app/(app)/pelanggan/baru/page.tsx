import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormPelanggan } from "../form-pelanggan";

export const metadata = { title: "Pelanggan baru" };

export default async function PelangganBaru() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  const supabase = await createClient();
  const [{ data: dh }, { data: sales }] = await Promise.all([
    supabase.from("price_lists").select("id, nama").eq("aktif", true).order("nama"),
    supabase.from("profiles").select("user_id, nama").eq("peran", "sales").eq("aktif", true).order("nama"),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Pelanggan baru</h1>
      <FormPelanggan daftarHarga={dh ?? []} sales={sales ?? []} bolehUbah />
    </div>
  );
}

import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { KelolaGudang } from "./kelola";

export const metadata = { title: "Gudang dan lokasi" };

export default async function Gudang() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("warehouses").select("id, nama, alamat, aktif, locations(id, kode, nama, tipe, aktif)").order("nama");
  const daftar = (data ?? []).map((g) => ({ ...g, locations: [...g.locations].sort((a, b) => a.kode.localeCompare(b.kode)) }));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Gudang dan lokasi</h1>
      <p className="max-w-prose text-sm text-muted">Lokasi bertipe karantina dipakai untuk barang retur atau bermasalah; stok di sana tidak bisa dijual.</p>
      <KelolaGudang daftar={daftar} />
    </div>
  );
}

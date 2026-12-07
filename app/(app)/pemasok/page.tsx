import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { KelolaPemasok } from "./kelola";

export const metadata = { title: "Pemasok" };

export default async function Pemasok() {
  const sesi = await ambilSesi();
  const supabase = await createClient();
  const { data } = await supabase.from("suppliers").select("id, nama, kontak, telp, alamat, aktif").order("nama");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Pemasok</h1>
      <KelolaPemasok daftar={data ?? []} bolehUbah={sesi.peran === "owner" || sesi.peran === "admin"} />
    </div>
  );
}

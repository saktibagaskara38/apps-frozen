import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { TambahDaftarHarga } from "./kelola";

export const metadata = { title: "Daftar harga" };

export default async function DaftarHarga() {
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("price_lists").select("id, nama, aktif, price_list_items(count)").order("nama");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Daftar harga</h1>
      <p className="max-w-prose text-sm text-muted">Tiap pelanggan ditetapkan ke satu daftar harga. Harga khusus per pelanggan diatur di halaman pelanggan.</p>
      {(sesi.peran === "owner" || sesi.peran === "admin") && <TambahDaftarHarga />}
      <Kartu>
        <ul className="divide-y divide-line">
          {(data ?? []).map((d) => (
            <li key={d.id}>
              <Link href={`/daftar-harga/${d.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 hover:bg-bg">
                <span className="font-medium">{d.nama}</span>
                <span className="text-sm text-muted">{d.price_list_items[0]?.count ?? 0} produk berharga</span>
              </Link>
            </li>
          ))}
        </ul>
      </Kartu>
    </div>
  );
}

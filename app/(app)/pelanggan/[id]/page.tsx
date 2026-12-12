import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormPelanggan } from "../form-pelanggan";
import { HargaKhusus } from "../harga-khusus";
import { Proyek } from "../proyek";

export const metadata = { title: "Pelanggan" };
const SATUAN = { pack: "pack", karton: "karton", kg: "kg" } as const;

export default async function DetailPelanggan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  const bolehUbah = sesi.peran === "owner" || sesi.peran === "admin";
  const supabase = await createClient();
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const lihatHarga = bolehUbah || sesi.peran === "keuangan" || sesi.peran === "sales";
  const [{ data: dh }, { data: sales }, { data: hk }, { data: produk }, { data: proyek }] = await Promise.all([
    supabase.from("price_lists").select("id, nama").order("nama"),
    supabase.from("profiles").select("user_id, nama").eq("peran", "sales").order("nama"),
    lihatHarga ? supabase.from("customer_prices").select("id, product_id, harga, products(nama, sku, pricing_unit)").eq("customer_id", id) : Promise.resolve({ data: [] }),
    bolehUbah ? supabase.from("products").select("id, nama, sku, pricing_unit").eq("aktif", true).order("nama") : Promise.resolve({ data: [] }),
    supabase.from("customer_sites").select("id, nama, alamat, aktif").eq("customer_id", id).order("nama"),
  ]);
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">{c.nama}</h1>
      <FormPelanggan bolehUbah={bolehUbah} daftarHarga={dh ?? []} sales={sales ?? []} awal={{ ...c }} />
      <Proyek customerId={c.id} bolehUbah={bolehUbah} items={proyek ?? []} />
      {lihatHarga && (
        <HargaKhusus customerId={c.id} bolehUbah={bolehUbah}
          items={(hk ?? []).flatMap((h) => "products" in h && h.products ? [{ id: h.id, product_id: h.product_id, nama: h.products.nama, sku: h.products.sku, satuan: SATUAN[h.products.pricing_unit], harga: h.harga }] : [])}
          produk={(produk ?? []).map((p) => ({ id: p.id, nama: p.nama, sku: p.sku, satuan: SATUAN[p.pricing_unit] }))} />
      )}
    </div>
  );
}

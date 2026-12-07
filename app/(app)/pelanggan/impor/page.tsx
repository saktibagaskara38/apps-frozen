import Link from "next/link";
import { notFound } from "next/navigation";
import { ImporCsv } from "@/components/impor/impor-csv";
import { ambilSesi } from "@/lib/auth/sesi";
import { TEMPLAT_PELANGGAN } from "@/lib/validasi/impor";
import { imporPelanggan } from "./aksi";

export const metadata = { title: "Impor pelanggan" };

export default async function ImporPelangganHalaman() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Impor pelanggan dari CSV</h1>
        <Link href="/pelanggan" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali ke pelanggan</Link>
      </div>
      <p className="max-w-prose text-sm text-muted">
        Unduh templat, isi, lalu pilih berkasnya. Tipe diisi reseller, agen, restoran, kafe, toko, katering, atau lainnya. Nomor WhatsApp ditulis 08… atau 62…; daftar harga harus sudah ada.
      </p>
      <ImporCsv judulTemplat="templat-pelanggan.csv" templat={TEMPLAT_PELANGGAN} kolomWajib={["nama"]} aksi={imporPelanggan} kembali="/pelanggan" />
    </div>
  );
}

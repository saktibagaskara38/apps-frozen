import Link from "next/link";
import { notFound } from "next/navigation";
import { ImporCsv } from "@/components/impor/impor-csv";
import { ambilSesi } from "@/lib/auth/sesi";
import { TEMPLAT_PRODUK } from "@/lib/validasi/impor";
import { imporProduk } from "./aksi";

export const metadata = { title: "Impor produk" };

export default async function ImporProduk() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner" && sesi.peran !== "admin") notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Impor produk dari CSV</h1>
        <Link href="/produk" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali ke produk</Link>
      </div>
      <p className="max-w-prose text-sm text-muted">
        Unduh templat, isi, lalu pilih berkasnya. Anda melihat pratinjau dan baris yang bermasalah sebelum apa pun disimpan.
        Kolom tracking diisi <code>tetap</code> atau <code>variabel</code>; satuan_harga diisi <code>pack</code>, <code>karton</code>, atau <code>kg</code>. Kategori harus sudah ada. Kolom merek wajib; untuk beberapa merek pisahkan dengan titik koma (mis. <code>Fiesta;Belfoods</code>), merek baru dibuat otomatis.
      </p>
      <ImporCsv judulTemplat="templat-produk.csv" templat={TEMPLAT_PRODUK} kolomWajib={["sku", "nama"]} aksi={imporProduk} kembali="/produk" />
    </div>
  );
}

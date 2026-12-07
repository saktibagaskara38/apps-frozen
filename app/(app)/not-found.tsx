import Link from "next/link";
import { KeadaanKosong } from "@/components/ui/kartu";

export default function TidakAda() {
  return (
    <KeadaanKosong judul="Halaman tidak ditemukan" petunjuk="Alamat salah, datanya sudah tidak ada, atau Anda tidak punya hak untuk melihatnya."
      aksi={<Link href="/" className="inline-flex min-h-11 items-center font-medium text-accent underline">Kembali ke Beranda</Link>} />
  );
}

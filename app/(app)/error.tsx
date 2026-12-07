"use client";

import { KeadaanKosong } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";

export default function GalatHalaman({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <KeadaanKosong judul="Halaman ini gagal dimuat" petunjuk="Mungkin koneksi sedang terputus atau ada gangguan sesaat. Data Anda aman. Coba muat ulang."
      aksi={<Tombol type="button" onClick={reset}>Coba lagi</Tombol>} />
  );
}

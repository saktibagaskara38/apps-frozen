import Link from "next/link";
import { notFound } from "next/navigation";
import { KeadaanKosong } from "@/components/ui/kartu";
import { NAV } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";

export default async function Segera({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const item = NAV.find((i) => i.href === "/" + slug[0]);
  if (!item || item.fase === undefined) notFound();
  const sesi = await ambilSesi();
  if (!item.peran.includes(sesi.peran)) {
    return <KeadaanKosong judul="Anda tidak punya akses ke halaman ini" petunjuk="Menu ini hanya untuk peran lain. Hubungi owner bila Anda memerlukannya."
      aksi={<Link href="/" className="font-medium text-accent underline">Kembali ke Beranda</Link>} />;
  }
  return (
    <KeadaanKosong judul={`${item.label} sedang disiapkan`} petunjuk={`Modul ini dibangun pada Fase ${item.fase}. Sementara itu, gunakan menu lain yang sudah tersedia.`}
      aksi={<Link href="/" className="font-medium text-accent underline">Kembali ke Beranda</Link>} />
  );
}

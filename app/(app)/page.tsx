import Link from "next/link";
import { IkonNavigasi } from "@/components/shell/ikon-nav";
import { Kartu } from "@/components/ui/kartu";
import { NAMA_PERAN, navUntuk } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";

export const metadata = { title: "Beranda" };

export default async function Beranda() {
  const sesi = await ambilSesi();
  const pintasan = navUntuk(sesi.peran).filter((i) => i.href !== "/");
  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-2xl font-semibold">Halo, {sesi.nama}</h2>
        <p className="text-muted">Masuk sebagai {NAMA_PERAN[sesi.peran]}. Ringkasan omzet, piutang, dan stok tampil di sini setelah modulnya selesai.</p>
      </section>
      <section aria-label="Pintasan">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {pintasan.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="block">
                <Kartu className="flex min-h-20 items-center gap-3 p-4 hover:border-accent">
                  <span className="text-accent"><IkonNavigasi nama={i.ikon} size={24} /></span>
                  <span className="font-medium">{i.label}</span>
                </Kartu>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

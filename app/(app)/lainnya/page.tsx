import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { TombolPasang } from "@/components/pwa/tombol-pasang";
import { IkonNavigasi } from "@/components/shell/ikon-nav";
import { PilihTema } from "@/components/ui/tema";
import { keluar } from "@/lib/auth/aksi";
import { NAMA_PERAN, navLainnya } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";

export const metadata = { title: "Lainnya" };

export default async function Lainnya() {
  const sesi = await ambilSesi();
  const baris = "flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-base hover:bg-bg";
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <section>
        <p className="font-medium">{sesi.nama}</p>
        <p className="text-sm text-muted">{sesi.email} · {NAMA_PERAN[sesi.peran]}</p>
      </section>
      <nav aria-label="Menu lainnya" className="rounded-lg border border-line bg-surface p-1">
        {navLainnya(sesi.peran).map((i) => (
          <Link key={i.href} href={i.href} className={baris}><IkonNavigasi nama={i.ikon} /> {i.label}</Link>
        ))}
        <Link href="/ganti-sandi" className={baris}><KeyRound size={20} strokeWidth={1.75} aria-hidden /> Ganti kata sandi</Link>
        <TombolPasang className="!min-h-12 !text-base" />
      </nav>
      <section aria-labelledby="tema-judul" className="space-y-2">
        <h2 id="tema-judul" className="text-sm font-medium">Tampilan</h2>
        <PilihTema />
      </section>
      <form action={keluar}>
        <button type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-line bg-surface font-medium text-crit">
          <LogOut size={20} strokeWidth={1.75} aria-hidden /> Keluar
        </button>
      </form>
    </div>
  );
}

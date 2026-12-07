"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { simpanNilaiLokal, useNilaiLokal } from "@/lib/hooks/penyimpanan";
import { KeyRound, LogOut, PanelLeftClose, PanelLeftOpen, Snowflake } from "lucide-react";
import { keluar } from "@/lib/auth/aksi";
import type { ItemNav } from "@/lib/auth/peran";
import { NAMA_PERAN, type Peran } from "@/lib/auth/peran";
import { TombolPasang } from "@/components/pwa/tombol-pasang";
import { PilihTema } from "@/components/ui/tema";
import { cn } from "@/lib/cn";
import { IkonNavigasi } from "./ikon-nav";

const KUNCI = "sidebar-lipat";

export function aktif(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function Sidebar({ items, nama, peran, namaUsaha }: { items: ItemNav[]; nama: string; peran: Peran; namaUsaha: string }) {
  const path = usePathname();
  // null = ikuti ukuran layar (tablet melipat, desktop terbuka); true/false = pilihan pengguna
  const v = useNilaiLokal(KUNCI);
  const lipat: boolean | null = v === "1" ? true : v === "0" ? false : null;
  const ubah = () => {
    const sekarangLipat = lipat ?? (window.innerWidth < 1024);
    simpanNilaiLokal(KUNCI, sekarangLipat ? "0" : "1");
  };
  const sempit = lipat === true ? "w-16" : lipat === false ? "w-60" : "w-16 lg:w-60";
  const tampilLabel = lipat === true ? "hidden" : lipat === false ? "inline" : "hidden lg:inline";

  return (
    <aside aria-label="Menu utama" className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface sm:flex", sempit)}>
      <div className="flex h-14 items-center gap-2 border-b border-line px-4">
        <Snowflake size={22} strokeWidth={1.75} aria-hidden className="shrink-0 text-accent" />
        <span className={cn("truncate text-sm font-semibold", tampilLabel)}>{namaUsaha}</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {items.map((i) => (
          <Link key={i.href} href={i.href} title={i.label} aria-current={aktif(path, i.href) ? "page" : undefined}
            className={cn("relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm hover:bg-bg",
              aktif(path, i.href) ? "bg-bg font-semibold text-ink before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r before:bg-accent" : "text-muted")}>
            <IkonNavigasi nama={i.ikon} />
            <span className={tampilLabel}>{i.label}</span>
          </Link>
        ))}
      </nav>
      <div className="space-y-1 border-t border-line p-2">
        <div className={cn("px-3 py-2 text-xs", tampilLabel)}>
          <p className="truncate font-medium text-ink">{nama}</p>
          <p className="text-muted">{NAMA_PERAN[peran]}</p>
        </div>
        <div className={cn("px-1 pb-1", tampilLabel)}><PilihTema /></div>
        <TombolPasang />
        <Link href="/ganti-sandi" title="Ganti kata sandi" className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm text-muted hover:bg-bg">
          <KeyRound size={20} strokeWidth={1.75} aria-hidden /> <span className={tampilLabel}>Ganti kata sandi</span>
        </Link>
        <form action={keluar}>
          <button type="submit" title="Keluar" className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm text-muted hover:bg-bg">
            <LogOut size={20} strokeWidth={1.75} aria-hidden /> <span className={tampilLabel}>Keluar</span>
          </button>
        </form>
        <button type="button" onClick={ubah} aria-label="Lipat atau buka menu samping"
          className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm text-muted hover:bg-bg">
          {lipat === true ? <PanelLeftOpen size={20} strokeWidth={1.75} aria-hidden /> : <PanelLeftClose size={20} strokeWidth={1.75} aria-hidden />}
          <span className={tampilLabel}>Lipat menu</span>
        </button>
      </div>
    </aside>
  );
}

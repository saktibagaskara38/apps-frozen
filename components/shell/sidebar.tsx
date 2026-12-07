"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { simpanNilaiLokal, useNilaiLokal } from "@/lib/hooks/penyimpanan";
import { KeyRound, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Logo } from "@/components/ui/logo";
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

export function inisial(nama: string) {
  return nama.split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0]?.toUpperCase()).join("") || "?";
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
  const sempit = lipat === true ? "w-[76px]" : lipat === false ? "w-64" : "w-[76px] lg:w-64";
  const tampilLabel = lipat === true ? "hidden" : lipat === false ? "inline" : "hidden lg:inline";
  const tengah = lipat === true ? "justify-center px-0" : lipat === false ? "px-3" : "justify-center px-0 lg:justify-start lg:px-3";
  // Item dengan alamat paling spesifik yang cocok dengan halaman ini yang disorot (Pengguna, bukan Pengaturan).
  const sorot = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => aktif(path, i.href))?.href;
  const butir = "flex min-h-11 items-center gap-3 rounded-2xl py-2 text-sm font-medium leading-tight text-muted transition-colors hover:bg-hover hover:text-ink";

  return (
    <aside aria-label="Menu utama" className={cn("sticky top-3 hidden shrink-0 flex-col m-3 mr-0 h-[calc(100dvh-1.5rem)] kaca rounded-3xl sm:flex", sempit)}>
      <div className={cn("flex min-h-16 items-center gap-3 px-4 py-2", lipat === true ? "justify-center px-0" : "")}>
        <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-accent text-accent-ink"><Logo size={22} /></span>
        <span className={cn("text-base font-bold leading-tight tracking-tight", tampilLabel)}>{namaUsaha}</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((i) => (
          <Link key={i.href} href={i.href} title={i.label} aria-current={sorot === i.href ? "page" : undefined}
            className={cn(butir, tengah, sorot === i.href && "bg-accent font-semibold !text-accent-ink shadow-[0_6px_14px_rgba(30,90,71,.25)] hover:bg-accent")}>
            <IkonNavigasi nama={i.ikon} />
            <span className={tampilLabel}>{i.label}</span>
          </Link>
        ))}
      </nav>
      <div className="space-y-1 border-t border-line p-3">
        <div className={cn("flex items-center gap-3 rounded-2xl bg-mute-bg p-2.5", lipat === true ? "justify-center" : "")}>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-ink">{inisial(nama)}</span>
          <div className={cn("min-w-0 text-xs", tampilLabel)}>
            <p className="text-sm font-semibold leading-tight text-ink">{nama}</p>
            <p className="text-muted">{NAMA_PERAN[peran]}</p>
          </div>
        </div>
        <div className={cn("px-1 py-1", tampilLabel)}><PilihTema ringkas /></div>
        <TombolPasang />
        <Link href="/ganti-sandi" title="Ganti kata sandi" className={cn(butir, tengah)}>
          <KeyRound size={20} strokeWidth={1.75} aria-hidden /> <span className={tampilLabel}>Ganti kata sandi</span>
        </Link>
        <form action={keluar}>
          <button type="submit" title="Keluar" className={cn(butir, tengah, "w-full")}>
            <LogOut size={20} strokeWidth={1.75} aria-hidden /> <span className={tampilLabel}>Keluar</span>
          </button>
        </form>
        <button type="button" onClick={ubah} aria-label="Lipat atau buka menu samping" className={cn(butir, tengah, "w-full")}>
          {lipat === true ? <PanelLeftOpen size={20} strokeWidth={1.75} aria-hidden /> : <PanelLeftClose size={20} strokeWidth={1.75} aria-hidden />}
          <span className={tampilLabel}>Lipat menu</span>
        </button>
      </div>
    </aside>
  );
}

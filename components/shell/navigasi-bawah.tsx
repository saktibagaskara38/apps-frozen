"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Banknote, LayoutGrid, Plus, ShoppingCart, Truck, Wallet } from "lucide-react";
import type { AksiCepat, ItemNav } from "@/lib/auth/peran";
import { cn } from "@/lib/cn";
import { IkonNavigasi } from "./ikon-nav";
import { aktif } from "./sidebar";

const IKON_CEPAT = { order: ShoppingCart, terima: Truck, bayar: Banknote, biaya: Wallet };

export function NavigasiBawah({ utama, aksi }: { utama: ItemNav[]; aksi: AksiCepat[] }) {
  const path = usePathname();
  // Terbuka hanya di halaman tempat tombol ditekan: pindah halaman menutupnya sendiri.
  const [bukaDi, setBukaDi] = useState<string | null>(null);
  const buka = bukaDi === path;
  const setBuka = (v: boolean | ((x: boolean) => boolean)) => setBukaDi((typeof v === "function" ? v(buka) : v) ? path : null);
  const butir = "flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-3xl px-0.5 text-center text-[11px] font-semibold leading-tight transition-colors";
  const kelas = (a: boolean) => cn(butir, a ? "bg-accent-soft text-accent-t" : "text-muted");
  const kiri = utama.slice(0, 2), kanan = utama.slice(2);
  const item = (i: ItemNav) => (
    <Link key={i.href} href={i.href} aria-current={aktif(path, i.href) ? "page" : undefined} className={kelas(aktif(path, i.href))}>
      <IkonNavigasi nama={i.ikon} size={22} /> {i.label}
    </Link>
  );
  return (
    <>
      {buka && <button type="button" aria-label="Tutup pintasan" onClick={() => setBuka(false)} className="fixed inset-0 z-30 bg-ink/25 backdrop-blur-[2px] sm:hidden" />}
      {buka && aksi.length > 0 && (
        <ul className="fixed inset-x-0 bottom-[calc(7.25rem+env(safe-area-inset-bottom))] z-40 mx-auto flex w-max max-w-[calc(100%-2rem)] flex-col items-stretch gap-2 sm:hidden">
          {aksi.map((a) => { const Ikon = IKON_CEPAT[a.ikon]; return (
            <li key={a.href}>
              <Link href={a.href} className="kaca flex min-h-12 items-center gap-3 rounded-full py-1.5 pl-2 pr-5 text-sm font-semibold">
                <span aria-hidden className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent-t"><Ikon size={18} strokeWidth={1.9} /></span>{a.label}
              </Link>
            </li>
          ); })}
        </ul>
      )}
      <nav aria-label="Menu utama" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center gap-0.5 kaca rounded-[36px] px-2 py-1.5 sm:hidden">
        {kiri.map(item)}
        <button type="button" aria-label="Buat baru" aria-expanded={buka} onClick={() => setBuka((v) => !v)}
          className={cn("-mt-8 grid size-16 shrink-0 place-items-center rounded-full border-[5px] border-[var(--surface-solid)] bg-gradient-to-br from-[#34967a] to-accent text-accent-ink shadow-[0_14px_28px_-8px_rgba(30,90,71,.8)] transition-transform duration-300", buka && "rotate-[135deg]")}>
          <Plus size={28} strokeWidth={2.2} aria-hidden />
        </button>
        {kanan.map(item)}
        <Link href="/lainnya" aria-current={path === "/lainnya" ? "page" : undefined} className={kelas(path === "/lainnya")}>
          <LayoutGrid size={22} strokeWidth={1.75} aria-hidden /> Menu
        </Link>
      </nav>
    </>
  );
}

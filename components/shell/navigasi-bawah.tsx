"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, Plus } from "lucide-react";
import type { ItemNav } from "@/lib/auth/peran";
import { cn } from "@/lib/cn";
import { IkonNavigasi } from "./ikon-nav";
import { aktif } from "./sidebar";

export function NavigasiBawah({ utama, lainnya, bolehOrder }: { utama: ItemNav[]; lainnya: ItemNav[]; bolehOrder: boolean }) {
  const path = usePathname();
  const adaLainnya = lainnya.length > 0;
  const butir = "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-3xl px-0.5 text-center text-[11px] font-medium leading-tight";
  const kelas = (a: boolean) => cn(butir, a ? "bg-accent font-semibold !text-accent-ink" : "text-muted");
  return (
    <>
      {bolehOrder && !path.startsWith("/penjualan/order/baru") && (
        <Link href="/penjualan/order/baru" aria-label="Order baru"
          className="fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-full bg-orange text-orange-ink shadow-[0_10px_24px_rgba(242,140,27,.45)] hover:brightness-110 sm:hidden">
          <Plus size={26} strokeWidth={2} aria-hidden />
        </Link>
      )}
      <nav aria-label="Menu utama" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex gap-1 kaca rounded-[28px] p-1.5 sm:hidden">
        {utama.map((i) => (
          <Link key={i.href} href={i.href} aria-current={aktif(path, i.href) ? "page" : undefined} className={kelas(aktif(path, i.href))}>
            <IkonNavigasi nama={i.ikon} /> {i.label}
          </Link>
        ))}
        {adaLainnya && (
          <Link href="/lainnya" aria-current={path === "/lainnya" ? "page" : undefined} className={kelas(path === "/lainnya")}>
            <Ellipsis size={20} strokeWidth={1.75} aria-hidden /> Lainnya
          </Link>
        )}
      </nav>
    </>
  );
}

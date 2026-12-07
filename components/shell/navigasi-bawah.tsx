"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import type { ItemNav } from "@/lib/auth/peran";
import { cn } from "@/lib/cn";
import { IkonNavigasi } from "./ikon-nav";
import { aktif } from "./sidebar";

export function NavigasiBawah({ utama, lainnya }: { utama: ItemNav[]; lainnya: ItemNav[] }) {
  const path = usePathname();
  const adaLainnya = lainnya.length > 0;
  const butir = "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs";
  return (
    <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden">
      {utama.map((i) => (
        <Link key={i.href} href={i.href} aria-current={aktif(path, i.href) ? "page" : undefined}
          className={cn(butir, aktif(path, i.href) ? "font-semibold text-accent before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-accent" : "text-muted")}>
          <IkonNavigasi nama={i.ikon} /> {i.label}
        </Link>
      ))}
      {adaLainnya && (
        <Link href="/lainnya" aria-current={path === "/lainnya" ? "page" : undefined}
          className={cn(butir, path === "/lainnya" ? "font-semibold text-accent before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-accent" : "text-muted")}>
          <Ellipsis size={20} strokeWidth={1.75} aria-hidden /> Lainnya
        </Link>
      )}
    </nav>
  );
}

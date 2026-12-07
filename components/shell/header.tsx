"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import type { ItemNav } from "@/lib/auth/peran";
import { aktif, inisial } from "./sidebar";

const KHUSUS: Record<string, string> = {
  "/lainnya": "Lainnya",
  "/ganti-sandi": "Ganti kata sandi",
  "/pengaturan/pengguna": "Pengguna",
};

export function Header({ items, namaUsaha, nama, bolehOrder, penukar }: { items: ItemNav[]; namaUsaha: string; nama: string; bolehOrder: boolean; penukar?: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const cocok = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => aktif(path, i.href));
  const judul = KHUSUS[path] ?? cocok?.label ?? namaUsaha;
  const tingkatAtas = path === "/" || items.some((i) => i.href === path);
  return (
    <header className="sticky top-0 z-20 mx-2 mt-2 flex min-h-16 items-center gap-1.5 kaca rounded-3xl px-3 py-2 sm:mx-4 sm:mt-3 sm:gap-2 sm:px-5">
      {!tingkatAtas && (
        <button type="button" aria-label="Kembali"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(cocok?.href ?? "/"))}
          className="-ml-1 grid size-10 shrink-0 place-items-center rounded-2xl hover:bg-hover">
          <ArrowLeft size={20} strokeWidth={1.75} aria-hidden />
        </button>
      )}
      <div className="min-w-0 flex-1 px-1 sm:px-0">
        <p className="hidden text-xs font-semibold uppercase tracking-wider text-muted sm:block">{namaUsaha}</p>
        <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{judul}</h1>
      </div>
      {penukar}
      {bolehOrder && !path.startsWith("/penjualan/order/baru") && (
        <Link href="/penjualan/order/baru" className="hidden min-h-11 items-center gap-2 rounded-2xl bg-orange px-4 text-sm font-bold text-orange-ink shadow-[0_6px_16px_rgba(242,140,27,.35)] hover:brightness-110 sm:inline-flex">
          <Plus size={18} strokeWidth={2} aria-hidden /> Order baru
        </Link>
      )}
      <span aria-hidden title={nama} className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-ink sm:hidden">{inisial(nama)}</span>
    </header>
  );
}

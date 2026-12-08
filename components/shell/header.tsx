"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import type { ItemNav } from "@/lib/auth/peran";
import { aktif, inisial } from "./sidebar";

const KHUSUS: Record<string, string> = {
  "/lainnya": "Menu",
  "/ganti-sandi": "Ganti kata sandi",
  "/pengaturan/pengguna": "Pengguna",
};

export function Header({ items, namaUsaha, nama, sapaan, bolehOrder, penukar }: { items: ItemNav[]; namaUsaha: string; nama: string; sapaan: string; bolehOrder: boolean; penukar?: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const cocok = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => aktif(path, i.href));
  const judul = KHUSUS[path] ?? cocok?.label ?? namaUsaha;
  const tingkatAtas = path === "/" || items.some((i) => i.href === path);
  const beranda = path === "/";
  const depan = nama.split(/\s+/)[0] ?? nama;
  return (
    <header className="relative z-20 mx-3 mt-[max(0.75rem,env(safe-area-inset-top))] flex min-h-14 items-center gap-2 rounded-3xl py-1 sm:sticky sm:top-3 sm:kaca sm:mx-4 sm:min-h-16 sm:gap-2 sm:px-5 sm:py-2">
      {beranda && (
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:hidden">
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-sm font-extrabold text-accent-t">{inisial(nama)}</span>
          <span className="flex min-w-0 flex-col leading-tight"><small className="text-xs text-muted">{sapaan},</small><b className="text-base font-bold">{depan}</b></span>
        </div>
      )}
      {!tingkatAtas && (
        <button type="button" aria-label="Kembali"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(cocok?.href ?? "/"))}
          className="kaca grid size-11 shrink-0 place-items-center rounded-full">
          <ArrowLeft size={20} strokeWidth={1.75} aria-hidden />
        </button>
      )}
      <div className={`min-w-0 flex-1 px-1 sm:px-0 ${beranda ? "hidden sm:block" : ""}`}>
        <p className="hidden text-xs font-semibold uppercase tracking-wider text-muted sm:block">{namaUsaha}</p>
        <h1 className="text-[22px] font-extrabold leading-tight tracking-tight sm:text-xl sm:font-bold">{judul}</h1>
      </div>
      {penukar}
      {bolehOrder && !path.startsWith("/penjualan/order/baru") && (
        <Link href="/penjualan/order/baru" className="hidden min-h-11 items-center gap-2 rounded-2xl bg-orange px-4 text-sm font-bold text-orange-ink shadow-[0_6px_16px_rgba(242,140,27,.35)] hover:brightness-110 sm:inline-flex">
          <Plus size={18} strokeWidth={2} aria-hidden /> Order baru
        </Link>
      )}
      {!beranda && <span aria-hidden title={nama} className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-ink sm:hidden">{inisial(nama)}</span>}
    </header>
  );
}

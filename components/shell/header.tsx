"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { ItemNav } from "@/lib/auth/peran";
import { aktif } from "./sidebar";

const KHUSUS: Record<string, string> = {
  "/lainnya": "Lainnya",
  "/ganti-sandi": "Ganti kata sandi",
  "/pengaturan/pengguna": "Pengguna",
};

export function Header({ items, namaUsaha }: { items: ItemNav[]; namaUsaha: string }) {
  const path = usePathname();
  const router = useRouter();
  const cocok = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => aktif(path, i.href));
  const judul = KHUSUS[path] ?? cocok?.label ?? namaUsaha;
  const tingkatAtas = path === "/" || items.some((i) => i.href === path);
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface px-2 pt-[env(safe-area-inset-top)] sm:px-4">
      {!tingkatAtas && (
        <button type="button" aria-label="Kembali"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(cocok?.href ?? "/"))}
          className="grid size-11 place-items-center rounded-md hover:bg-bg">
          <ArrowLeft size={20} strokeWidth={1.75} aria-hidden />
        </button>
      )}
      <h1 className="truncate px-2 text-xl font-semibold sm:px-0">{judul}</h1>
    </header>
  );
}

"use client";

import { forwardRef } from "react";
import { useFormStatus } from "react-dom";
import { usePwa } from "@/components/pwa/pwa-provider";
import { cn } from "@/lib/cn";

type Varian = "utama" | "sekunder" | "polos" | "bahaya";
const KELAS: Record<Varian, string> = {
  utama: "bg-gradient-to-b from-[#2b7a61] to-accent text-accent-ink shadow-[0_6px_16px_rgba(30,90,71,.28)] hover:brightness-110 dark:from-accent dark:to-accent",
  sekunder: "border border-[var(--glass-line)] bg-surface text-ink backdrop-blur-md hover:border-accent hover:bg-hover",
  polos: "text-ink hover:bg-hover",
  bahaya: "bg-crit text-white hover:brightness-110 dark:text-[#0e1417]",
};

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  varian?: Varian;
  /** Aksi yang mengubah data: dimatikan saat offline dan saat form sedang dikirim */
  menyimpan?: boolean;
};

export const Tombol = forwardRef<HTMLButtonElement, Props>(function Tombol(
  { varian = "utama", menyimpan = false, className, disabled, children, title, ...rest }, ref,
) {
  const { online } = usePwa();
  const { pending } = useFormStatus();
  const mati = disabled || (menyimpan && (!online || pending));
  return (
    <button ref={ref} disabled={mati} aria-busy={menyimpan && pending ? true : undefined}
      title={menyimpan && !online ? "Butuh koneksi untuk menyimpan" : title}
      className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl text-center px-4 text-sm font-semibold transition-[filter,background-color] disabled:cursor-not-allowed disabled:opacity-50", KELAS[varian], className)}
      {...rest}>
      {children}
    </button>
  );
});

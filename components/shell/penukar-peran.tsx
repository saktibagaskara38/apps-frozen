"use client";

import { useTransition } from "react";
import { Eye } from "lucide-react";
import { gantiTampilan } from "@/lib/auth/aksi";
import { NAMA_PERAN, PERAN, type Peran } from "@/lib/auth/peran";

/** Hanya untuk owner: melihat aplikasi sebagai peran lain tanpa masuk ke akun lain. */
export function PenukarPeran({ aktif }: { aktif: Peran }) {
  const [sibuk, mulai] = useTransition();
  return (
    <label className="flex min-h-11 shrink-0 items-center gap-1.5 ml-auto rounded-2xl border border-[var(--glass-line)] bg-surface px-2.5 text-sm hover:border-accent sm:gap-2 sm:px-3">
      <Eye size={16} strokeWidth={1.75} aria-hidden className="hidden shrink-0 text-muted min-[400px]:block" />
      <span className="sr-only md:not-sr-only md:text-muted">Lihat sebagai</span>
      <select value={aktif} disabled={sibuk} onChange={(e) => mulai(() => gantiTampilan(e.target.value === "owner" ? "" : e.target.value))}
        className="min-h-9 w-auto max-w-[8.5rem] bg-transparent text-[13px] font-semibold text-ink focus:outline-none sm:max-w-none sm:text-sm">
        {PERAN.map((p) => <option key={p} value={p}>{p === "owner" ? "Owner (saya)" : NAMA_PERAN[p]}</option>)}
      </select>
    </label>
  );
}

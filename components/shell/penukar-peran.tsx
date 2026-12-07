"use client";

import { useTransition } from "react";
import { Eye } from "lucide-react";
import { gantiTampilan } from "@/lib/auth/aksi";
import { NAMA_PERAN, PERAN, type Peran } from "@/lib/auth/peran";

/** Hanya untuk owner: melihat aplikasi sebagai peran lain tanpa masuk ke akun lain. */
export function PenukarPeran({ aktif }: { aktif: Peran }) {
  const [sibuk, mulai] = useTransition();
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm hover:border-accent">
      <Eye size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
      <span className="sr-only md:not-sr-only md:text-muted">Lihat sebagai</span>
      <select value={aktif} disabled={sibuk} onChange={(e) => mulai(() => gantiTampilan(e.target.value === "owner" ? "" : e.target.value))}
        className="min-h-9 max-w-28 bg-transparent font-semibold text-ink focus:outline-none sm:max-w-none">
        {PERAN.map((p) => <option key={p} value={p}>{p === "owner" ? "Owner (akun saya)" : NAMA_PERAN[p]}</option>)}
      </select>
    </label>
  );
}

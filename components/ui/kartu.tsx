import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export function Kartu({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-surface shadow-card", className)} {...rest} />;
}

type Nada = "ok" | "warn" | "crit" | "info";
const NADA: Record<Nada, { kelas: string; Ikon: typeof Info }> = {
  ok: { kelas: "bg-ok-bg text-ok border-ok", Ikon: CircleCheck },
  warn: { kelas: "bg-warn-bg text-warn border-warn", Ikon: TriangleAlert },
  crit: { kelas: "bg-crit-bg text-crit border-crit", Ikon: CircleAlert },
  info: { kelas: "bg-accent-soft text-accent-t border-accent", Ikon: Info },
};

/** Lencana status: selalu ikon + teks, bukan warna saja */
export function Lencana({ nada, children }: { nada: Nada; children: React.ReactNode }) {
  const { kelas, Ikon } = NADA[nada];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1 rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold", kelas.split(" ").filter((k) => !k.startsWith("border-")).join(" "))}>
      <Ikon size={12} strokeWidth={2} aria-hidden /> {children}
    </span>
  );
}

export function Pesan({ nada, children }: { nada: Nada; children: React.ReactNode }) {
  const { kelas, Ikon } = NADA[nada];
  return (
    <p role={nada === "crit" ? "alert" : "status"} className={cn("flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink shadow-card")}>
      <Ikon size={18} strokeWidth={1.75} aria-hidden className={cn("mt-0.5 shrink-0", kelas.split(" ")[1])} /> <span>{children}</span>
    </p>
  );
}

export function KeadaanKosong({ judul, petunjuk, aksi }: { judul: string; petunjuk: string; aksi?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-start gap-3 py-12">
      <h2 className="text-xl font-semibold">{judul}</h2>
      <p className="text-muted">{petunjuk}</p>
      {aksi}
    </div>
  );
}

export function Kerangka({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-line", className)} />;
}

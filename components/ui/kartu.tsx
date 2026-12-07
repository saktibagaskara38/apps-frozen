import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export function Kartu({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-line bg-surface", className)} {...rest} />;
}

type Nada = "ok" | "warn" | "crit" | "info";
const NADA: Record<Nada, { kelas: string; Ikon: typeof Info }> = {
  ok: { kelas: "text-ok border-ok", Ikon: CircleCheck },
  warn: { kelas: "text-warn border-warn", Ikon: TriangleAlert },
  crit: { kelas: "text-crit border-crit", Ikon: CircleAlert },
  info: { kelas: "text-accent border-accent", Ikon: Info },
};

/** Lencana status: selalu ikon + teks, bukan warna saja */
export function Lencana({ nada, children }: { nada: Nada; children: React.ReactNode }) {
  const { kelas, Ikon } = NADA[nada];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium", kelas)}>
      <Ikon size={12} strokeWidth={2} aria-hidden /> {children}
    </span>
  );
}

export function Pesan({ nada, children }: { nada: Nada; children: React.ReactNode }) {
  const { kelas, Ikon } = NADA[nada];
  return (
    <p role={nada === "crit" ? "alert" : "status"} className={cn("flex items-start gap-2 rounded-md border-l-4 bg-surface px-3 py-2 text-sm text-ink", kelas.split(" ")[1])}>
      <Ikon size={18} strokeWidth={1.75} aria-hidden className={cn("mt-0.5 shrink-0", kelas.split(" ")[0])} /> <span>{children}</span>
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

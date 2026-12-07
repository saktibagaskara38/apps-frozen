import Link from "next/link";
import type { ReactNode } from "react";
import { Kartu } from "@/components/ui/kartu";
import { Sparkline } from "@/components/ui/grafik";
import { cn } from "@/lib/cn";

export type NadaKpi = "normal" | "ok" | "warn" | "crit";
const NILAI: Record<NadaKpi, string> = { normal: "text-ink", ok: "text-ink", warn: "text-warn", crit: "text-crit" };
const IKON: Record<NadaKpi, string> = { normal: "bg-accent-soft text-accent-t", ok: "bg-accent-soft text-accent-t", warn: "bg-warn-bg text-warn", crit: "bg-crit-bg text-crit" };
const SPARK: Record<NadaKpi, string> = { normal: "text-accent", ok: "text-ok", warn: "text-warn", crit: "text-crit" };

export function KartuKpi({ href, label, nilai, nada = "normal", ikon, catatan, tren, spark }: {
  href: string; label: string; nilai: string; nada?: NadaKpi; ikon: ReactNode; catatan?: ReactNode; tren?: { teks: string; nada: "ok" | "crit" | "mute" }; spark?: number[];
}) {
  return (
    <Link href={href} className="block rounded-2xl focus-visible:outline-offset-4">
      <Kartu className="flex h-full flex-col gap-1.5 p-4 transition-colors hover:border-accent">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-[10px]", IKON[nada])}>{ikon}</span>
          <p className="text-[13px] font-medium leading-tight text-muted">{label}</p>
        </div>
        <p className={cn("text-2xl font-bold tracking-tight tabular-nums", NILAI[nada])}>{nilai}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0 text-xs text-muted">
            {tren && <span className={cn("inline-flex rounded-full px-2 py-0.5 font-semibold", tren.nada === "ok" ? "bg-ok-bg text-ok" : tren.nada === "crit" ? "bg-crit-bg text-crit" : "bg-mute-bg text-muted")}>{tren.teks}</span>}
            {catatan && <p className={cn(tren && "mt-1")}>{catatan}</p>}
          </div>
          {spark && <Sparkline data={spark} className={SPARK[nada]} />}
        </div>
      </Kartu>
    </Link>
  );
}

export function PanelBeranda({ judul, sub, aksi, className, children }: { judul: string; sub?: string; aksi?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Kartu className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-1 pt-4">
        <div><h2 className="text-[15px] font-semibold tracking-tight">{judul}</h2>{sub && <p className="text-[13px] text-muted">{sub}</p>}</div>
        {aksi}
      </div>
      {children}
    </Kartu>
  );
}

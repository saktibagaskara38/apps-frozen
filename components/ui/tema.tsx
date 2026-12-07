"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { simpanNilaiLokal, useNilaiLokal } from "@/lib/hooks/penyimpanan";

type Tema = "sistem" | "terang" | "gelap";
const KUNCI = "tema";

export const SKRIP_TEMA = `try{var t=localStorage.getItem("${KUNCI}");if(t==="terang")document.documentElement.dataset.theme="light";else if(t==="gelap")document.documentElement.dataset.theme="dark";}catch(e){}`;

function terapkan(t: Tema) {
  const el = document.documentElement;
  if (t === "terang") el.dataset.theme = "light";
  else if (t === "gelap") el.dataset.theme = "dark";
  else delete el.dataset.theme;
}

export function PilihTema({ ringkas = false }: { ringkas?: boolean }) {
  const tersimpan = useNilaiLokal(KUNCI);
  const tema: Tema = tersimpan === "terang" || tersimpan === "gelap" ? tersimpan : "sistem";
  const pilih = (t: Tema) => {
    simpanNilaiLokal(KUNCI, t === "sistem" ? null : t);
    terapkan(t);
  };
  const opsi: Array<{ id: Tema; label: string; Ikon: typeof Sun }> = [
    { id: "sistem", label: "Ikuti sistem", Ikon: Monitor },
    { id: "terang", label: "Terang", Ikon: Sun },
    { id: "gelap", label: "Gelap", Ikon: Moon },
  ];
  return (
    <div role="radiogroup" aria-label="Tema tampilan" className={`${ringkas ? "flex w-full" : "inline-flex"} rounded-2xl border border-[var(--glass-line)] bg-surface p-0.5`}>
      {opsi.map(({ id, label, Ikon }) => (
        <button key={id} type="button" role="radio" aria-checked={tema === id} onClick={() => pilih(id)}
          className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm ${tema === id ? "bg-accent text-accent-ink font-medium" : "text-muted hover:text-ink"}`}>
          <Ikon size={16} strokeWidth={1.75} aria-hidden /> <span className={ringkas ? "sr-only" : undefined}>{label}</span>
        </button>
      ))}
    </div>
  );
}

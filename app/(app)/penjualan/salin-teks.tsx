"use client";

import { useState } from "react";
import { Tombol } from "@/components/ui/tombol";

export function SalinTeks({ teks, label }: { teks: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <span className="inline-flex items-center gap-2">
      <Tombol type="button" varian="sekunder" onClick={async () => { try { await navigator.clipboard.writeText(teks); setOk(true); setTimeout(() => setOk(false), 2000); } catch { setOk(false); } }}>{label}</Tombol>
      {ok && <span role="status" className="text-sm text-ok">Tersalin</span>}
    </span>
  );
}

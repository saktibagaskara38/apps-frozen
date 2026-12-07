"use client";

import { Download } from "lucide-react";
import { usePwa } from "./pwa-provider";

export function TombolPasang({ className = "" }: { className?: string }) {
  const { bisaPasang, pasang } = usePwa();
  if (!bisaPasang) return null;
  return (
    <button type="button" onClick={() => void pasang()}
      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-hover ${className}`}>
      <Download size={20} strokeWidth={1.75} aria-hidden /> Pasang aplikasi
    </button>
  );
}

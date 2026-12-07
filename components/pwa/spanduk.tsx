"use client";

import { simpanNilaiLokal, useNilaiLokal } from "@/lib/hooks/penyimpanan";
import { RefreshCw, Share, WifiOff, X } from "lucide-react";
import { usePwa } from "./pwa-provider";

const KUNCI_IOS = "petunjuk-ios-ditutup";

export function SpandukPwa() {
  const { online, ios, standalone, versiBaruSiap, muatUlang } = usePwa();
  const ditutup = useNilaiLokal(KUNCI_IOS) === "1";
  const petunjukIos = ios && !standalone && !ditutup;

  return (
    <div className="space-y-px" role="region" aria-label="Pemberitahuan aplikasi">
      {!online && (
        <p role="status" className="flex items-center gap-2 bg-crit px-4 py-2 text-sm font-medium text-white dark:text-[#0e1417]">
          <WifiOff size={16} strokeWidth={1.75} aria-hidden /> Tidak ada koneksi. Butuh koneksi untuk menyimpan.
        </p>
      )}
      {versiBaruSiap && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-accent px-4 py-2 text-sm text-accent-ink">
          <RefreshCw size={16} strokeWidth={1.75} aria-hidden /> Versi baru siap.
          <button type="button" onClick={muatUlang} className="min-h-8 font-semibold underline underline-offset-2">Muat ulang</button>
        </p>
      )}
      {petunjukIos && (
        <p className="flex items-center gap-2 bg-surface px-4 py-2 text-sm text-ink border-b border-line">
          <Share size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-accent" />
          <span className="flex-1">Ketuk Bagikan, lalu Tambah ke Layar Utama.</span>
          <button type="button" aria-label="Tutup petunjuk" className="grid size-8 place-items-center"
            onClick={() => simpanNilaiLokal(KUNCI_IOS, "1")}>
            <X size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </p>
      )}
    </div>
  );
}

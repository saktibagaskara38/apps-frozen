"use client";

import { useSyncExternalStore } from "react";

const PERISTIWA = "penyimpanan-lokal";

function langganan(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PERISTIWA, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PERISTIWA, cb);
  };
}

/** Membaca localStorage tanpa setState di effect; di server selalu null. */
export function useNilaiLokal(kunci: string): string | null {
  return useSyncExternalStore(
    langganan,
    () => {
      try { return localStorage.getItem(kunci); } catch { return null; }
    },
    () => null,
  );
}

export function simpanNilaiLokal(kunci: string, nilai: string | null) {
  try {
    if (nilai === null) localStorage.removeItem(kunci); else localStorage.setItem(kunci, nilai);
  } catch { /* penyimpanan dimatikan: abaikan */ }
  window.dispatchEvent(new Event(PERISTIWA));
}

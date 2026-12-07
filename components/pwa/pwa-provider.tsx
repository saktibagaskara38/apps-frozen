"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

type PwaState = {
  online: boolean;
  standalone: boolean;
  ios: boolean;
  bisaPasang: boolean;
  versiBaruSiap: boolean;
  pasang: () => Promise<void>;
  muatUlang: () => void;
};

const Ctx = createContext<PwaState | null>(null);

export function usePwa(): PwaState {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePwa harus dipakai di dalam PwaProvider");
  return v;
}

const langgananOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};
const langgananStandalone = (cb: () => void) => {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const bacaStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const bacaIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const tanpaLangganan = () => () => {};

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const online = useSyncExternalStore(langgananOnline, () => navigator.onLine, () => true);
  const standalone = useSyncExternalStore(langgananStandalone, bacaStandalone, () => false);
  const ios = useSyncExternalStore(tanpaLangganan, bacaIos, () => false);
  const [promptEvt, setPromptEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [menunggu, setMenunggu] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    const sebelumPasang = (e: Event) => { e.preventDefault(); setPromptEvt(e as BeforeInstallPromptEvent); };
    const terpasang = () => setPromptEvt(null);
    window.addEventListener("beforeinstallprompt", sebelumPasang);
    window.addEventListener("appinstalled", terpasang);

    // Versi baru service worker: hanya menandai; muat ulang menunggu pilihan pengguna.
    let batal = false;
    const pantau = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting && navigator.serviceWorker.controller) setMenunggu(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const baru = reg.installing;
        baru?.addEventListener("statechange", () => {
          if (baru.state === "installed" && navigator.serviceWorker.controller && !batal) setMenunggu(baru);
        });
      });
    };
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.getRegistration().then((r) => { if (r) pantau(r); });
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (sessionStorage.getItem("sw-muat-ulang") === "1") { sessionStorage.removeItem("sw-muat-ulang"); window.location.reload(); }
      });
    }

    return () => {
      batal = true;
      window.removeEventListener("beforeinstallprompt", sebelumPasang);
      window.removeEventListener("appinstalled", terpasang);
    };
  }, []);

  const pasang = useCallback(async () => {
    if (!promptEvt) return;
    await promptEvt.prompt();
    await promptEvt.userChoice;
    setPromptEvt(null);
  }, [promptEvt]);

  const muatUlang = useCallback(() => {
    if (!menunggu) return;
    sessionStorage.setItem("sw-muat-ulang", "1");
    menunggu.postMessage({ type: "SKIP_WAITING" });
  }, [menunggu]);

  const nilai = useMemo<PwaState>(
    () => ({ online, standalone, ios, bisaPasang: Boolean(promptEvt) && !standalone, versiBaruSiap: Boolean(menunggu), pasang, muatUlang }),
    [online, standalone, ios, promptEvt, menunggu, pasang, muatUlang],
  );
  return <Ctx.Provider value={nilai}>{children}</Ctx.Provider>;
}

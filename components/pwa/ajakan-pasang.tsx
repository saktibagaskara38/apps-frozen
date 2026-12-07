"use client";

import { useState, useSyncExternalStore } from "react";
import { Download, EllipsisVertical, Monitor, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { simpanNilaiLokal, useNilaiLokal } from "@/lib/hooks/penyimpanan";
import { usePwa } from "./pwa-provider";

const KUNCI = "ajakan-pasang-ditutup";
export type Perangkat = "ios" | "android" | "desktop";

export function deteksiPerangkat(ua: string, platform: string, titikSentuh: number): Perangkat {
  if (/iphone|ipad|ipod/i.test(ua) || (platform === "MacIntel" && titikSentuh > 1)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

const tanpaLangganan = () => () => {};
const bacaPerangkat = (): Perangkat => deteksiPerangkat(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

function Langkah({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent-t">{n}</span>
      <span className="pt-0.5 text-sm">{children}</span>
    </li>
  );
}

/** Ajakan memasang aplikasi (PWA) dengan langkah sesuai perangkat pengguna. Sembunyi bila sudah terpasang atau ditutup. */
export function AjakanPasang() {
  const { standalone, bisaPasang, pasang } = usePwa();
  const perangkat = useSyncExternalStore(tanpaLangganan, bacaPerangkat, () => null);
  const ditutup = useNilaiLokal(KUNCI) === "1";
  const [terbuka, setTerbuka] = useState(false);
  if (!perangkat || standalone || ditutup) return null;

  const nama = perangkat === "ios" ? "iPhone/iPad" : perangkat === "android" ? "Android" : "komputer";
  const Ikon = perangkat === "desktop" ? Monitor : Smartphone;

  return (
    <section aria-label="Pasang aplikasi" className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-t"><Ikon size={20} strokeWidth={1.75} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">Pasang aplikasi di {nama} Anda</h2>
          <p className="text-sm text-muted">Buka lebih cepat dari layar utama, tampil layar penuh seperti aplikasi biasa.</p>
        </div>
        <button type="button" aria-label="Tutup ajakan pasang" onClick={() => simpanNilaiLokal(KUNCI, "1")} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover">
          <X size={18} strokeWidth={1.75} aria-hidden />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {bisaPasang && (
          <button type="button" onClick={() => void pasang()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
            <Download size={18} aria-hidden /> Pasang sekarang
          </button>
        )}
        <button type="button" aria-expanded={terbuka} onClick={() => setTerbuka((v) => !v)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-medium hover:bg-hover">
          {terbuka ? "Sembunyikan caranya" : "Lihat caranya"}
        </button>
      </div>

      {terbuka && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          {perangkat === "ios" && (
            <ol className="space-y-3">
              <Langkah n={1}>Buka aplikasi ini di <b>Safari</b> (bukan di dalam aplikasi lain seperti WhatsApp atau Instagram).</Langkah>
              <Langkah n={2}>Ketuk tombol <b>Bagikan</b> <Share size={14} className="inline align-text-bottom" aria-hidden /> di bagian bawah (iPhone) atau atas (iPad) layar.</Langkah>
              <Langkah n={3}>Gulir, lalu pilih <b>Tambah ke Layar Utama</b> <PlusSquare size={14} className="inline align-text-bottom" aria-hidden />.</Langkah>
              <Langkah n={4}>Ketuk <b>Tambah</b>. Ikon aplikasi muncul di layar utama; buka dari sana.</Langkah>
            </ol>
          )}
          {perangkat === "android" && (
            <ol className="space-y-3">
              <Langkah n={1}>Buka aplikasi ini di <b>Chrome</b>.</Langkah>
              {bisaPasang
                ? <Langkah n={2}>Ketuk <b>Pasang sekarang</b> di atas, lalu <b>Instal</b>.</Langkah>
                : <Langkah n={2}>Ketuk menu <b>titik tiga</b> <EllipsisVertical size={14} className="inline align-text-bottom" aria-hidden /> di pojok kanan atas.</Langkah>}
              {!bisaPasang && <Langkah n={3}>Pilih <b>Instal aplikasi</b> (atau <b>Tambahkan ke layar utama</b>), lalu <b>Instal</b>.</Langkah>}
              <Langkah n={bisaPasang ? 3 : 4}>Ikon aplikasi muncul di layar utama atau laci aplikasi.</Langkah>
            </ol>
          )}
          {perangkat === "desktop" && (
            <ol className="space-y-3">
              <Langkah n={1}>Buka aplikasi ini di <b>Chrome</b> atau <b>Edge</b>.</Langkah>
              <Langkah n={2}>Klik ikon <b>Instal</b> <Download size={14} className="inline align-text-bottom" aria-hidden /> di ujung kanan bilah alamat, atau menu titik tiga → <b>Instal</b>.</Langkah>
              <Langkah n={3}>Klik <b>Instal</b>. Aplikasi terbuka di jendela sendiri dan bisa dibuka dari menu Start/Launchpad.</Langkah>
            </ol>
          )}
          <p className="text-xs text-muted">Ajakan ini hilang sendiri setelah aplikasi terpasang. Anda juga bisa menutupnya dengan tombol X.</p>
        </div>
      )}
    </section>
  );
}

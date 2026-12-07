import { Snowflake } from "lucide-react";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3 text-accent">
        <Snowflake size={28} strokeWidth={1.75} aria-hidden />
        <span className="text-sm font-medium tracking-wide">Distribusi frozen food</span>
      </div>
      <h1 className="text-3xl font-semibold">Fondasi aplikasi siap</h1>
      <p className="text-muted">
        Fase 0 selesai: token desain, font, dan struktur proyek sudah terpasang. Masuk dan modul
        stok menyusul di fase berikutnya.
      </p>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div className="border-l-4 border-ok bg-surface p-3"><dt className="text-muted">Aman</dt><dd className="num font-mono">Rp1.250.000</dd></div>
        <div className="border-l-4 border-warn bg-surface p-3"><dt className="text-muted">Mendekati</dt><dd className="num font-mono">12,4 kg</dd></div>
        <div className="border-l-4 border-crit bg-surface p-3"><dt className="text-muted">Kritis</dt><dd className="num font-mono">7 Des 2026</dd></div>
      </dl>
    </main>
  );
}

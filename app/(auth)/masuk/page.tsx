import { FileText, MessageCircle, Snowflake } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { createClient } from "@/lib/supabase/server";
import { tujuanAman } from "@/lib/auth/tujuan";
import { FormMasuk } from "./form-masuk";

export const metadata = { title: "Masuk" };

const POIN = [
  { Ikon: Snowflake, teks: "Stok per batch, otomatis FEFO" },
  { Ikon: FileText, teks: "Faktur dan surat jalan PDF dalam satu klik" },
  { Ikon: MessageCircle, teks: "Pengingat piutang lewat WhatsApp" },
];

export default async function Masuk({ searchParams }: { searchParams: Promise<{ lanjut?: string; e?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("nama_usaha").maybeSingle().then((r) => r, () => ({ data: null }));
  const lanjut = q.lanjut ? tujuanAman(q.lanjut) : undefined;
  const nama = data?.nama_usaha ?? "Distribusi";
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <aside aria-hidden className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-[linear-gradient(160deg,#2b7a61_0%,#1e5a47_55%,#0f3326_100%)] p-14 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_500px_at_15%_0%,rgba(255,255,255,0.18),transparent_60%)]" />
        <div className="relative flex items-center gap-3 text-lg font-bold">
          <span className="grid size-10 place-items-center rounded-xl bg-white/20"><Logo size={24} /></span>{nama}
        </div>
        <div className="relative">
          <p className="max-w-md text-5xl font-extrabold leading-[1.08] tracking-tight">Distribusi frozen food, tertata rapi.</p>
          <ul className="mt-8 space-y-4">
            {POIN.map(({ Ikon, teks }) => (
              <li key={teks} className="flex items-center gap-3 font-medium"><span className="grid size-9 place-items-center rounded-xl bg-white/15"><Ikon size={18} strokeWidth={1.75} /></span>{teks}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">Aplikasi manajemen distribusi</p>
      </aside>
      <div className="flex items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <div className="kaca w-full max-w-sm space-y-6 rounded-[32px] p-7">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-ink"><Logo size={24} /></span>
            <span className="text-xl font-bold">{nama}</span>
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Masuk</h1>
            <p className="mt-1 text-muted">Gunakan akun yang dibuat owner. Pendaftaran mandiri tidak tersedia.</p>
          </div>
          <FormMasuk lanjut={lanjut} info={q.e === "nonaktif" ? "Akun Anda tidak aktif. Hubungi owner." : undefined} />
        </div>
      </div>
    </div>
  );
}

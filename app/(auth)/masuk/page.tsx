import { Snowflake } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { tujuanAman } from "@/lib/auth/tujuan";
import { FormMasuk } from "./form-masuk";

export const metadata = { title: "Masuk" };

export default async function Masuk({ searchParams }: { searchParams: Promise<{ lanjut?: string; e?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("nama_usaha").maybeSingle().then((r) => r, () => ({ data: null }));
  const lanjut = q.lanjut ? tujuanAman(q.lanjut) : undefined;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 text-accent">
        <Snowflake size={32} strokeWidth={1.75} aria-hidden />
        <span className="text-xl font-semibold text-ink">{data?.nama_usaha ?? "Distribusi"}</span>
      </div>
      <div>
        <h1 className="text-2xl font-semibold">Masuk</h1>
        <p className="text-muted">Gunakan akun yang dibuat owner. Pendaftaran mandiri tidak tersedia.</p>
      </div>
      <FormMasuk lanjut={lanjut} info={q.e === "nonaktif" ? "Akun Anda tidak aktif. Hubungi owner." : undefined} />
    </div>
  );
}

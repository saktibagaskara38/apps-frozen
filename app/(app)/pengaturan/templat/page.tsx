import Link from "next/link";
import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { VARIABEL_TEMPLAT } from "@/lib/pengingat/templat";
import { createClient } from "@/lib/supabase/server";
import { FormTemplat } from "./form-templat";

export const metadata = { title: "Templat pesan" };

export default async function Templat() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("message_templates").select("id, kode, nama, isi, aktif, urutan").order("urutan");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Templat pesan pengingat</h1>
        <Link href="/pengaturan" className="min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali ke pengaturan</Link>
      </div>
      <p className="text-sm text-muted">Variabel yang bisa dipakai: {VARIABEL_TEMPLAT.map((v) => `{${v}}`).join(" ")}</p>
      {(data ?? []).map((t) => <FormTemplat key={t.id} t={t} />)}
      <h2 className="text-lg font-semibold">Tambah templat</h2>
      <FormTemplat t={{ kode: "", nama: "", isi: "", aktif: true, urutan: (data?.length ?? 0) + 1 }} />
    </div>
  );
}

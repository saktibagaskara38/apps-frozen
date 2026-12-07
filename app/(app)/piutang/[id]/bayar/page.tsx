import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormBayar } from "../../form-bayar";

export const metadata = { title: "Catat pembayaran" };

export default async function Bayar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const supabase = await createClient();
  const [{ data: c }, { data: faktur }, { data: usaha }] = await Promise.all([
    supabase.from("customers").select("id, nama").eq("id", id).maybeSingle(),
    supabase.from("v_invoice_balance").select("invoice_id, nomor, jatuh_tempo, sisa").eq("customer_id", id).eq("status", "terbit").gt("sisa", 0).order("jatuh_tempo"),
    supabase.from("settings").select("timezone").maybeSingle(),
  ]);
  if (!c) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Pembayaran dari {c.nama}</h1>
      <FormBayar customerId={c.id} hariIni={hariIniDi(usaha?.timezone)} faktur={(faktur ?? []).map((f) => ({ id: f.invoice_id ?? "", nomor: f.nomor ?? "", jatuh_tempo: f.jatuh_tempo ?? "", sisa: Number(f.sisa) }))} />
    </div>
  );
}

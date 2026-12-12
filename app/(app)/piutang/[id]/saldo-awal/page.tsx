import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormSaldoAwal } from "../../form-saldo-awal";

export const metadata = { title: "Saldo piutang awal" };

export default async function SaldoAwal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const supabase = await createClient();
  const [{ data: c }, { data: proyek }, { data: usaha }, { data: ada }] = await Promise.all([
    supabase.from("customers").select("id, nama").eq("id", id).maybeSingle(),
    supabase.from("customer_sites").select("id, nama").eq("customer_id", id).order("nama"),
    supabase.from("settings").select("timezone").maybeSingle(),
    supabase.from("invoices").select("id, nomor, tgl, total, status").eq("customer_id", id).eq("saldo_awal", true).order("created_at", { ascending: false }),
  ]);
  if (!c) notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Saldo piutang awal {c.nama}</h1>
        <Link href={`/piutang/${c.id}`} className="ml-auto min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Kembali</Link>
      </div>
      <Pesan nada="info">Untuk tagihan lama sebelum aplikasi dipakai. Tidak dihitung sebagai omzet atau laba. Pembayarannya dicatat seperti biasa. Salah catat? Batalkan fakturnya dari halaman faktur.</Pesan>
      <FormSaldoAwal customerId={c.id} proyek={proyek ?? []} hariIni={hariIniDi(usaha?.timezone)} />
      {!!ada?.length && (
        <section className="space-y-2"><h2 className="text-lg font-semibold">Sudah dicatat</h2>
          <Kartu><ul className="divide-y divide-line">{ada.map((f) => (
            <li key={f.id}><Link href={`/penjualan/faktur/${f.id}`} className="flex min-h-12 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
              <span className="flex-1">{f.nomor} · {formatTanggal(f.tgl)}{f.status === "batal" ? " · batal" : ""}</span><span className="tabular-nums">{formatRupiah(Number(f.total))}</span></Link></li>))}</ul></Kartu></section>
      )}
    </div>
  );
}

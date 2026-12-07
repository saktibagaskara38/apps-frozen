import Link from "next/link";
import { notFound } from "next/navigation";
import { KeadaanKosong, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Piutang" };

export default async function Piutang() {
  if ((await ambilSesi()).peran === "gudang") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("v_receivable_aging").select("*").order("terlambat_maks", { ascending: false });
  const baris = data ?? [];
  const jumlah = (k: "belum_jatuh_tempo" | "hari_0_7" | "hari_8_14" | "hari_15_30" | "hari_di_atas_30" | "total_sisa") => baris.reduce((a, b) => a + Number(b[k] ?? 0), 0);
  const kolom = [["Belum jatuh tempo", "belum_jatuh_tempo"], ["0–7 hari", "hari_0_7"], ["8–14 hari", "hari_8_14"], ["15–30 hari", "hari_15_30"], ["Lebih dari 30 hari", "hari_di_atas_30"]] as const;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Piutang</h1>
      {!baris.length ? <KeadaanKosong judul="Tidak ada piutang" petunjuk="Semua faktur sudah lunas, atau belum ada faktur yang terbit." /> : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-line bg-surface p-3"><dt className="text-xs text-muted">Total piutang</dt><dd className="text-lg font-semibold tabular-nums">{formatRupiah(jumlah("total_sisa"))}</dd></div>
            {kolom.map(([l, k]) => <div key={k} className="rounded-lg border border-line bg-surface p-3"><dt className="text-xs text-muted">{l}</dt><dd className="text-lg font-semibold tabular-nums">{formatRupiah(jumlah(k))}</dd></div>)}
          </dl>
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {baris.map((b) => (
              <li key={b.customer_id}>
                <Link href={`/piutang/${b.customer_id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                  <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{b.pelanggan}</span><span className="text-xs text-muted">{String(b.jumlah_faktur)} faktur terbuka</span></span>
                  {Number(b.terlambat_maks) > 0 && <Lencana nada={Number(b.terlambat_maks) > 14 ? "crit" : "warn"}>Terlambat {String(b.terlambat_maks)} hari</Lencana>}
                  <span className="font-medium tabular-nums">{formatRupiah(Number(b.total_sisa))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

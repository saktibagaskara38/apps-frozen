import { notFound } from "next/navigation";
import { KeadaanKosong, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormBatalBiaya, FormBiaya, FormKategori, FormKendaraan } from "./form-biaya";

export const metadata = { title: "Biaya" };

function batasBulan(bulan: string): { dari: string; sampai: string } {
  const [y, m] = bulan.split("-").map(Number) as [number, number];
  const akhir = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { dari: `${bulan}-01`, sampai: `${bulan}-${String(akhir).padStart(2, "0")}` };
}

export default async function Biaya({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const tulis = sesi.peran === "owner" || sesi.peran === "keuangan";
  const supabase = await createClient();
  const { data: usaha } = await supabase.from("settings").select("timezone").maybeSingle();
  const hariIni = hariIniDi(usaha?.timezone);
  const bulan = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.bulan ?? "") ? sp.bulan! : hariIni.slice(0, 7);
  const { dari, sampai } = batasBulan(bulan);
  const [{ data: kategori }, { data: biaya }, { data: kendaraan }] = await Promise.all([
    supabase.from("expense_categories").select("id, nama, jenis").eq("aktif", true).order("nama"),
    supabase.from("expenses").select("id, tgl, jumlah, catatan, penerima, status, batal_alasan, bukti_path, expense_categories(nama, jenis), vehicles(nama, plat)").gte("tgl", dari).lte("tgl", sampai).order("tgl", { ascending: false }).order("created_at", { ascending: false }).limit(300),
    supabase.from("vehicles").select("id, nama, plat, aktif").order("nama"),
  ]);
  const aktif = (biaya ?? []).filter((b) => b.status === "aktif");
  const total = aktif.filter((b) => b.expense_categories?.jenis !== "prive").reduce((a, b) => a + Number(b.jumlah), 0);
  const totalPrive = aktif.filter((b) => b.expense_categories?.jenis === "prive").reduce((a, b) => a + Number(b.jumlah), 0);
  const perKategori = new Map<string, number>();
  for (const b of aktif.filter((x) => x.expense_categories?.jenis !== "prive")) perKategori.set(b.expense_categories?.nama ?? "-", (perKategori.get(b.expense_categories?.nama ?? "-") ?? 0) + Number(b.jumlah));
  const bukti = new Map<string, string>();
  await Promise.all((biaya ?? []).filter((b) => b.bukti_path).map(async (b) => {
    const { data } = await supabase.storage.from("bukti").createSignedUrl(b.bukti_path!, 300);
    if (data?.signedUrl) bukti.set(b.id, data.signedUrl);
  }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-end gap-3">
        <h1 className="sr-only">Biaya</h1>
        <form role="search" className="flex w-full items-end gap-2 sm:w-auto">
          <label className="min-w-0 flex-1 space-y-1 text-sm font-medium sm:flex-none">Bulan<input type="month" name="bulan" defaultValue={bulan} className="block min-h-11 w-full min-w-44 rounded-md border border-line bg-surface px-3 text-base" /></label>
          <button className="min-h-11 rounded-md border border-line bg-surface px-4 text-sm font-medium">Tampilkan</button>
        </form>
      </div>
      {tulis && <FormBiaya kategori={kategori ?? []} kendaraan={(kendaraan ?? []).filter((k) => k.aktif)} hariIni={hariIni} />}
      <p className="text-sm text-muted">Total biaya operasional bulan ini <span className="text-lg font-semibold text-ink tabular-nums">{formatRupiah(total)}</span>
        {[...perKategori.entries()].map(([n, v]) => <span key={n}> · {n} {formatRupiah(v)}</span>)}</p>
      {totalPrive > 0 && <p className="text-sm text-muted">Prive bulan ini (tidak termasuk biaya operasional) <span className="font-semibold text-ink tabular-nums">{formatRupiah(totalPrive)}</span></p>}
      {!biaya?.length ? <KeadaanKosong judul="Belum ada biaya di bulan ini" petunjuk="Catat biaya operasional seperti bensin, listrik freezer, gaji, dan sewa." /> : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {biaya.map((b) => (
            <li key={b.id} className="space-y-2 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 basis-40"><span className={`block font-medium ${b.status === "batal" ? "line-through" : ""}`}>{b.expense_categories?.nama}</span><span className="text-xs text-muted">{formatTanggal(b.tgl)}{b.vehicles ? ` · ${b.vehicles.nama}` : ""}{b.penerima ? ` · ${b.penerima}` : ""}{b.catatan ? ` · ${b.catatan}` : ""}</span></span>
                {bukti.get(b.id) && <a href={bukti.get(b.id)} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-accent underline">Lihat bukti</a>}
                {b.status === "batal" ? <Lencana nada="crit">Batal: {b.batal_alasan}</Lencana> : <span className="font-medium tabular-nums">{formatRupiah(Number(b.jumlah))}</span>}
              </div>
              {tulis && b.status === "aktif" && <FormBatalBiaya id={b.id} />}
            </li>
          ))}
        </ul>
      )}
      {tulis && <FormKategori />}
      {tulis && <FormKendaraan kendaraan={kendaraan ?? []} />}
    </div>
  );
}

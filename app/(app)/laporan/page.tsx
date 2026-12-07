import Link from "next/link";
import { notFound } from "next/navigation";
import { Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { adalahLaporan, bangunLaporan, JENIS_LAPORAN, rentangValid, teksSel } from "@/lib/laporan/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Laporan" };

export default async function Laporan({ searchParams }: { searchParams: Promise<{ r?: string; dari?: string; sampai?: string }> }) {
  const sp = await searchParams;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const kode = adalahLaporan(sp.r ?? "") ? (sp.r as (typeof JENIS_LAPORAN)[number]["kode"]) : "laba-rugi";
  const jenis = JENIS_LAPORAN.find((j) => j.kode === kode)!;
  const supabase = await createClient();
  const { data: usaha } = await supabase.from("settings").select("timezone").maybeSingle();
  const hariIni = hariIniDi(usaha?.timezone);
  const dari = rentangValid(sp.dari) ? sp.dari : `${hariIni.slice(0, 8)}01`;
  const sampai = rentangValid(sp.sampai) ? sp.sampai : hariIni;
  let tabel: Awaited<ReturnType<typeof bangunLaporan>> | null = null; let galat = false;
  try { tabel = dari > sampai ? null : await bangunLaporan(supabase, kode, dari, sampai); } catch { galat = true; }
  const q = jenis.pakaiTanggal ? `?dari=${dari}&sampai=${sampai}` : "";
  const tabKelas = (a: boolean) => `inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium ${a ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Laporan</h1>
      <nav aria-label="Jenis laporan" className="flex overflow-x-auto border-b border-line">
        {JENIS_LAPORAN.map((j) => <Link key={j.kode} href={`/laporan?r=${j.kode}${j.pakaiTanggal ? `&dari=${dari}&sampai=${sampai}` : ""}`} aria-current={j.kode === kode ? "page" : undefined} className={tabKelas(j.kode === kode)}>{j.nama}</Link>)}
      </nav>
      {jenis.pakaiTanggal && (
        <form className="flex flex-wrap items-end gap-3" role="search">
          <input type="hidden" name="r" value={kode} />
          <label className="space-y-1 text-sm font-medium">Dari<input type="date" name="dari" defaultValue={dari} className="block min-h-11 rounded-md border border-line bg-surface px-3 text-base" /></label>
          <label className="space-y-1 text-sm font-medium">Sampai<input type="date" name="sampai" defaultValue={sampai} className="block min-h-11 rounded-md border border-line bg-surface px-3 text-base" /></label>
          <button className="min-h-11 rounded-md border border-line bg-surface px-4 text-sm font-medium">Terapkan</button>
        </form>
      )}
      {dari > sampai && <Pesan nada="crit">Tanggal awal tidak boleh setelah tanggal akhir.</Pesan>}
      {galat && <Pesan nada="crit">Laporan gagal dimuat. Coba lagi sebentar lagi.</Pesan>}
      {tabel && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{tabel.judul}</h2>
            <a href={`/api/laporan/${kode}${q}`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-medium">Ekspor CSV</a>
          </div>
          {tabel.catatan && <p className="text-sm text-muted">{tabel.catatan}</p>}
          {!tabel.baris.length ? <p className="py-8 text-muted">Tidak ada data pada rentang ini.</p> : (
            <div className="overflow-x-auto rounded-lg border border-line bg-surface">
              <table className="w-full min-w-max text-sm">
                <caption className="sr-only">{tabel.judul}</caption>
                <thead><tr className="border-b border-line text-left">{tabel.kolom.map((k) => <th key={k.kunci} scope="col" className={`px-3 py-2 font-medium ${k.tipe === "teks" ? "" : "text-right"}`}>{k.label}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {tabel.baris.map((b, i) => <tr key={i}>{tabel.kolom.map((k) => <td key={k.kunci} className={`px-3 py-2 ${k.tipe === "teks" || k.tipe === "tanggal" ? "" : "text-right tabular-nums"}`}>{teksSel(k, b[k.kunci])}</td>)}</tr>)}
                </tbody>
                {tabel.total && <tfoot><tr className="border-t-2 border-line font-semibold">{tabel.kolom.map((k) => <td key={k.kunci} className={`px-3 py-2 ${k.tipe === "teks" ? "" : "text-right tabular-nums"}`}>{tabel.total![k.kunci] == null ? "" : teksSel(k, tabel.total![k.kunci])}</td>)}</tr></tfoot>}
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

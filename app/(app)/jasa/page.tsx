import Link from "next/link";
import { notFound } from "next/navigation";
import { KeadaanKosong, Kartu, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";
import { FormBiayaTrip, FormKontrak, FormTagihanSewa, FormTrip, TombolAktifKontrak } from "./form-jasa";

export const metadata = { title: "Sewa dan ekspedisi" };

export default async function Jasa({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "sewa" } = await searchParams;
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) notFound();
  const tulis = sesi.peran === "owner" || sesi.peran === "keuangan";
  const tab = t === "ekspedisi" ? "ekspedisi" : "sewa";
  const supabase = await createClient();
  const { data: usaha } = await supabase.from("settings").select("timezone").maybeSingle();
  const hariIni = hariIniDi(usaha?.timezone);
  const bulan = hariIni.slice(0, 7);
  const { data: pelanggan } = await supabase.from("customers").select("id, nama").eq("aktif", true).order("nama");
  const tabKelas = (a: boolean) => `inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium ${a ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`;
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Sewa dan ekspedisi</h1>
      <nav aria-label="Jenis jasa" className="flex border-b border-line">
        <Link href="/jasa?t=sewa" aria-current={tab === "sewa" ? "page" : undefined} className={tabKelas(tab === "sewa")}>Sewa storage</Link>
        <Link href="/jasa?t=ekspedisi" aria-current={tab === "ekspedisi" ? "page" : undefined} className={tabKelas(tab === "ekspedisi")}>Ekspedisi</Link>
      </nav>
      {tab === "sewa" ? <Sewa pelanggan={pelanggan ?? []} tulis={tulis} bulan={bulan} /> : <Ekspedisi pelanggan={pelanggan ?? []} tulis={tulis} hariIni={hariIni} />}
    </div>
  );
}

async function Sewa({ pelanggan, tulis, bulan }: { pelanggan: Array<{ id: string; nama: string }>; tulis: boolean; bulan: string }) {
  const supabase = await createClient();
  const [{ data: kontrak }, { data: tagihan }] = await Promise.all([
    supabase.from("storage_contracts").select("id, nama, tarif_tetap, satuan, tarif_per_satuan, aktif, customers(nama)").order("aktif", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("storage_bills").select("id, contract_id, periode, qty, total, invoices(id, nomor, status), storage_contracts(nama, satuan, customers(nama))").order("created_at", { ascending: false }).limit(30),
  ]);
  return (
    <>
      {tulis && <FormKontrak pelanggan={pelanggan} />}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Kontrak sewa</h2>
        {!kontrak?.length ? <KeadaanKosong judul="Belum ada kontrak sewa" petunjuk="Buat kontrak dengan tarif tetap bulanan, tarif per volume, atau gabungan keduanya." /> : (
          <Kartu><ul className="divide-y divide-line">
            {kontrak.map((k) => (
              <li key={k.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{k.customers?.nama} · {k.nama}</span>
                    <span className="text-xs text-muted">{Number(k.tarif_tetap) > 0 ? `Tetap ${formatRupiah(Number(k.tarif_tetap))}/bulan` : ""}{Number(k.tarif_tetap) > 0 && Number(k.tarif_per_satuan) > 0 ? " + " : ""}{Number(k.tarif_per_satuan) > 0 ? `${formatRupiah(Number(k.tarif_per_satuan))}/${k.satuan}/bulan` : ""}</span></span>
                  {!k.aktif && <Lencana nada="warn">Tidak aktif</Lencana>}
                  {tulis && <TombolAktifKontrak id={k.id} aktif={k.aktif} />}
                </div>
                {k.aktif && <FormTagihanSewa kontrakId={k.id} satuan={k.satuan} adaVolume={Number(k.tarif_per_satuan) > 0} bulan={bulan} />}
              </li>
            ))}
          </ul></Kartu>
        )}
      </section>
      {!!tagihan?.length && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Tagihan terakhir</h2>
          <Kartu><ul className="divide-y divide-line">
            {tagihan.map((b) => (
              <li key={b.id}>{b.invoices ? <Link href={`/penjualan/faktur/${b.invoices.id}`} className="flex min-h-12 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{b.storage_contracts?.customers?.nama} · {b.periode.slice(0, 7)}</span><span className="text-xs text-muted">{b.invoices.nomor}{Number(b.qty) > 0 ? ` · ${Number(b.qty)} ${b.storage_contracts?.satuan}` : ""}</span></span>
                {b.invoices.status === "batal" && <Lencana nada="crit">Batal</Lencana>}
                <span className="tabular-nums">{formatRupiah(Number(b.total))}</span></Link> : null}</li>
            ))}
          </ul></Kartu>
        </section>
      )}
    </>
  );
}

async function Ekspedisi({ pelanggan, tulis, hariIni }: { pelanggan: Array<{ id: string; nama: string }>; tulis: boolean; hariIni: string }) {
  const supabase = await createClient();
  const [{ data: trip }, { data: kendaraan }] = await Promise.all([
    supabase.from("transport_trips").select("id, tgl, asal, tujuan, sopir, tagihan, uang_jalan, bbm, fee, biaya_lain, customers(nama), vehicles(nama), invoices(id, nomor, status)").order("tgl", { ascending: false }).order("created_at", { ascending: false }).limit(60),
    supabase.from("vehicles").select("id, nama, plat").eq("aktif", true).order("nama"),
  ]);
  return (
    <>
      <FormTrip pelanggan={pelanggan} kendaraan={kendaraan ?? []} hariIni={hariIni} />
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Trip terakhir</h2>
        {!trip?.length ? <KeadaanKosong judul="Belum ada trip" petunjuk="Catat trip, tagihan ke pelanggan, dan biayanya. Faktur terbit otomatis dan laba trip dihitung." /> : (
          <Kartu><ul className="divide-y divide-line">
            {trip.map((r) => {
              const biaya = Number(r.uang_jalan) + Number(r.bbm) + Number(r.fee) + Number(r.biaya_lain);
              const batal = r.invoices?.status === "batal";
              return (
                <li key={r.id} className="space-y-2 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="min-w-0 flex-1 basis-48"><span className={`block font-medium ${batal ? "line-through" : ""}`}>{r.customers?.nama} · {[r.asal, r.tujuan].filter(Boolean).join(" → ") || "Trip"}</span>
                      <span className="text-xs text-muted">{formatTanggal(r.tgl)}{r.vehicles ? ` · ${r.vehicles.nama}` : ""}{r.sopir ? ` · ${r.sopir}` : ""}{r.invoices ? ` · ` : ""}{r.invoices && <Link href={`/penjualan/faktur/${r.invoices.id}`} className="underline">{r.invoices.nomor}</Link>}</span></span>
                    {batal ? <Lencana nada="crit">Faktur batal</Lencana> : <span className="text-right text-sm tabular-nums"><span className="block">{formatRupiah(Number(r.tagihan))} − {formatRupiah(biaya)}</span><span className="block font-semibold">Laba {formatRupiah(Number(r.tagihan) - biaya)}</span></span>}
                  </div>
                  {tulis && !batal && <FormBiayaTrip id={r.id} uangJalan={Number(r.uang_jalan)} bbm={Number(r.bbm)} fee={Number(r.fee)} biayaLain={Number(r.biaya_lain)} />}
                </li>
              );
            })}
          </ul></Kartu>
        )}
      </section>
    </>
  );
}

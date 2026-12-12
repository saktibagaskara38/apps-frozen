import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { rincianProyek, type KonteksPengingat } from "@/lib/pengingat/templat";
import { createClient } from "@/lib/supabase/server";
import { AlokasiSaldo, FormBatalBayar } from "../aksi-dokumen";
import { PengingatWa } from "../pengingat-wa";

export const metadata = { title: "Piutang pelanggan" };

export default async function PiutangPelanggan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (sesi.peran === "gudang") notFound();
  const keu = ["owner", "admin", "keuangan"].includes(sesi.peran);
  const supabase = await createClient();
  const [{ data: c }, { data: faktur }, { data: bayar }, { data: lebih }, { data: tpl }, konteks, { data: proyek }] = await Promise.all([
    supabase.from("customers").select("id, nama, wa_nomor, tempo_hari, limit_kredit").eq("id", id).maybeSingle(),
    supabase.from("v_invoice_balance").select("*").eq("customer_id", id).gt("sisa", 0).order("jatuh_tempo"),
    supabase.from("payments").select("id, nomor, tgl, metode, jumlah, status").eq("customer_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("v_customer_credit").select("saldo_lebih_bayar").eq("customer_id", id).maybeSingle(),
    keu ? supabase.from("message_templates").select("id, kode, nama, isi").eq("aktif", true).order("urutan") : Promise.resolve({ data: [] }),
    keu ? supabase.rpc("build_reminder_context", { p_customer: id }) : Promise.resolve({ data: null }),
    supabase.from("customer_sites").select("id, nama").eq("customer_id", id),
  ]);
  if (!c) notFound();
  const total = (faktur ?? []).reduce((a, f) => a + Number(f.sisa), 0);
  const saldoLebih = Number(lebih?.saldo_lebih_bayar ?? 0);
  const k = konteks.data as KonteksPengingat | null;
  const namaProyek = new Map((proyek ?? []).map((p) => [p.id, p.nama]));
  const rincian = rincianProyek((faktur ?? []).map((f) => ({ invoice_id: f.invoice_id ?? "", nomor: f.nomor ?? "", tgl: f.tgl ?? "", jatuh_tempo: f.jatuh_tempo ?? "", total: Number(f.total), sudah_dibayar: 0, sisa: Number(f.sisa), hari_terlambat: Number(f.hari_terlambat), proyek: f.site_id ? namaProyek.get(f.site_id) ?? null : null })));
  const bayarAktif = (bayar ?? []).filter((b) => b.status === "aktif");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{c.nama}</h1>
        <Link href="/piutang" className="ml-auto min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua piutang</Link>
      </div>
      <Kartu className="grid gap-2 p-4 text-sm sm:grid-cols-4">
        <p><span className="text-muted">Total sisa tagihan</span><br /><span className="text-lg font-semibold tabular-nums">{formatRupiah(total)}</span></p>
        <p><span className="text-muted">Limit kredit</span><br />{Number(c.limit_kredit) > 0 ? formatRupiah(Number(c.limit_kredit)) : "Tanpa limit"}</p>
        <p><span className="text-muted">Tempo</span><br />{c.tempo_hari} hari</p>
        <p><span className="text-muted">Saldo lebih bayar</span><br />{formatRupiah(saldoLebih)}</p>
      </Kartu>
      {keu && (
        <div className="flex flex-wrap items-start gap-3">
          <Link href={`/piutang/${c.id}/bayar`} className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink">Catat pembayaran</Link>
          <Link href={`/piutang/${c.id}/saldo-awal`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-medium">Saldo piutang awal</Link>
        </div>
      )}
      {rincian.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Sisa tagihan per proyek</h2>
          <Kartu><ul className="divide-y divide-line">
            {rincian.map((r) => (
              <li key={r.proyek} className="flex flex-wrap items-center gap-x-3 px-4 py-2">
                <span className="min-w-0 flex-1 basis-40 font-medium">{r.proyek}</span>
                <span className="text-xs text-muted">{r.jumlah} faktur</span>
                <span className="font-medium tabular-nums">{formatRupiah(r.sisa)}</span>
              </li>
            ))}
          </ul></Kartu>
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Faktur terbuka</h2>
        {!faktur?.length ? <p className="text-muted">Tidak ada faktur terbuka.</p> : (
          <Kartu><ul className="divide-y divide-line">
            {faktur.map((f) => (
              <li key={f.invoice_id}><Link href={`/penjualan/faktur/${f.invoice_id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{f.nomor}{f.saldo_awal ? " · Saldo awal" : ""}</span><span className="text-xs text-muted">Jatuh tempo {formatTanggal(f.jatuh_tempo ?? "")}{f.site_id && namaProyek.get(f.site_id) ? ` · ${namaProyek.get(f.site_id)}` : ""}</span></span>
                {Number(f.hari_terlambat) > 0 ? <Lencana nada={Number(f.hari_terlambat) > 14 ? "crit" : "warn"}>Terlambat {String(f.hari_terlambat)} hari</Lencana> : <Lencana nada="info">Belum jatuh tempo</Lencana>}
                <span className="font-medium tabular-nums">{formatRupiah(Number(f.sisa))}</span></Link></li>
            ))}
          </ul></Kartu>
        )}
      </section>
      {keu && k && (faktur?.length ?? 0) > 0 && <PengingatWa konteks={k} templat={tpl ?? []} />}
      {keu && saldoLebih > 0 && !!faktur?.length && (
        <section className="space-y-2"><h2 className="text-lg font-semibold">Alokasikan saldo lebih bayar</h2>
          <AlokasiSaldo customerId={c.id} pembayaran={bayarAktif.map((b) => ({ id: b.id, nomor: b.nomor }))} faktur={faktur.map((f) => ({ id: f.invoice_id ?? "", nomor: f.nomor ?? "", sisa: Number(f.sisa) }))} /></section>
      )}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Riwayat pembayaran</h2>
        {!bayar?.length ? <p className="text-muted">Belum ada pembayaran.</p> : (
          <Kartu><ul className="divide-y divide-line">
            {bayar.map((b) => (
              <li key={b.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-3">
                  <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{b.nomor}</span><span className="text-xs text-muted">{formatTanggal(b.tgl)} · {b.metode}</span></span>
                  <span className="tabular-nums">{formatRupiah(Number(b.jumlah))}</span>
                  {b.status === "batal" ? <Lencana nada="crit">Batal</Lencana> : <a href={`/api/pembayaran/${b.id}/pdf`} target="_blank" rel="noopener" className="text-sm font-medium text-accent underline">Kuitansi</a>}
                </div>
                {keu && b.status === "aktif" && <FormBatalBayar id={b.id} customerId={c.id} />}
              </li>
            ))}
          </ul></Kartu>
        )}
      </section>
    </div>
  );
}

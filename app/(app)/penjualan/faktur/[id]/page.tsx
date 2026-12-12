import Link from "next/link";
import { notFound } from "next/navigation";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatBerat, formatRupiah, formatTanggal } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { FormBatalFaktur, FormBatalRetur } from "../../aksi-dokumen";
import { SalinTeks } from "../../salin-teks";

export const metadata = { title: "Faktur" };

export default async function DetailFaktur({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesi = await ambilSesi();
  if (sesi.peran === "gudang") notFound();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const supabase = await createClient();
  const [{ data: f }, { data: saldo }, { data: usaha }, { data: retur }] = await Promise.all([
    supabase.from("invoices").select("*, customers(nama, wa_nomor), customer_sites(nama), invoice_items(id, deskripsi, nomor_batch, qty_dasar, berat_gram, pricing_unit, harga_satuan, jumlah, created_at)").eq("id", id).maybeSingle(),
    supabase.from("v_invoice_balance").select("dibayar, kredit_retur, sisa, hari_terlambat").eq("invoice_id", id).maybeSingle(),
    supabase.from("settings").select("nama_usaha, info_pembayaran").maybeSingle(),
    supabase.from("sales_returns").select("id, credit_note_nomor, tgl, alasan, total, status").eq("invoice_id", id).order("created_at", { ascending: false }),
  ]);
  if (!f) notFound();
  const batal = f.status === "batal";
  const sisa = Number(saldo?.sisa ?? f.total);
  const teksWa = `Halo ${f.customers?.nama}, berikut faktur ${f.nomor}${f.customer_sites?.nama ? ` (proyek ${f.customer_sites.nama})` : ""} tanggal ${formatTanggal(f.tgl)} dari ${usaha?.nama_usaha ?? ""}.\nTotal ${formatRupiah(Number(f.total))}, jatuh tempo ${formatTanggal(f.jatuh_tempo)}.${usaha?.info_pembayaran ? `\n${usaha.info_pembayaran}` : ""}\nTerima kasih.`;
  const items = [...f.invoice_items].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Faktur {f.nomor}</h1>
        {f.saldo_awal && <Lencana nada="info">Saldo awal</Lencana>}
        {f.jenis_jasa && <Lencana nada="info">{f.jenis_jasa === "sewa" ? "Sewa storage" : "Ekspedisi"}</Lencana>}
        {batal ? <Lencana nada="crit">Batal</Lencana> : f.status === "lunas" || sisa <= 0 ? <Lencana nada="ok">Lunas</Lencana> : <Lencana nada="info">Terbit</Lencana>}
        <Link href="/penjualan?t=faktur" className="ml-auto min-h-11 content-center text-sm font-medium text-accent underline underline-offset-2">Semua faktur</Link>
      </div>
      {batal && f.batal_alasan && <Pesan nada="crit">Dibatalkan: {f.batal_alasan}</Pesan>}
      <Kartu className="grid gap-2 p-4 text-sm sm:grid-cols-4">
        <p><span className="text-muted">Pelanggan</span><br /><span className="font-medium">{f.customers?.nama}</span>{f.customer_sites?.nama && <span className="block text-sm text-muted">Proyek: {f.customer_sites.nama}</span>}</p>
        <p><span className="text-muted">Tanggal</span><br />{formatTanggal(f.tgl)}</p>
        <p><span className="text-muted">Jatuh tempo</span><br />{formatTanggal(f.jatuh_tempo)}</p>
        <p><span className="text-muted">Sisa tagihan</span><br /><span className="font-semibold tabular-nums">{formatRupiah(batal ? 0 : sisa)}</span></p>
      </Kartu>
      <Kartu>
        {f.saldo_awal || f.jenis_jasa ? <p className="p-4 text-sm text-muted">{f.catatan ?? "Saldo piutang awal"}{f.saldo_awal ? ". Tagihan lama sebelum aplikasi dipakai, tanpa rincian barang." : ""}</p> : <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4">
              <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{i.deskripsi}</span><span className="text-xs text-muted">Batch {i.nomor_batch ?? "-"}</span></span>
              <span className="text-sm tabular-nums">{i.berat_gram > 0 ? `${i.qty_dasar} karton · ${formatBerat(i.berat_gram)}` : `${i.qty_dasar}`} × {formatRupiah(Number(i.harga_satuan))}/{i.pricing_unit}</span>
              <span className="w-28 text-right text-sm font-medium tabular-nums">{formatRupiah(Number(i.jumlah))}</span>
            </li>
          ))}
        </ul>}
        <dl className="space-y-1 border-t border-line p-4 text-right text-sm">
          <div><dt className="inline text-muted">Subtotal </dt><dd className="inline tabular-nums">{formatRupiah(Number(f.subtotal))}</dd></div>
          {f.is_pkp && <div><dt className="inline text-muted">DPP </dt><dd className="inline tabular-nums">{formatRupiah(Number(f.dpp))}</dd></div>}
          {f.is_pkp && <div><dt className="inline text-muted">PPN </dt><dd className="inline tabular-nums">{formatRupiah(Number(f.ppn))}</dd></div>}
          <div className="text-base font-semibold"><dt className="inline">Total </dt><dd className="inline tabular-nums">{formatRupiah(Number(f.total))}</dd></div>
        </dl>
      </Kartu>
      {!batal && (
        <div className="flex flex-wrap items-center gap-3">
          <a href={`/api/faktur/${f.id}/pdf`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-ink">Unduh PDF</a>
          <SalinTeks teks={teksWa} label="Salin teks WhatsApp" />
        </div>
      )}
      {admin && !batal && <Link href={`/penjualan/faktur/${f.id}/retur`} className="inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4 text-sm font-medium">Buat retur</Link>}
      {!!retur?.length && (
        <section className="space-y-2"><h2 className="text-lg font-semibold">Retur dan credit note</h2>
          <Kartu><ul className="divide-y divide-line">{retur.map((r) => (
            <li key={r.id} className="space-y-2 px-4 py-3">
              <div className="flex flex-wrap items-center gap-3"><span className="flex-1">{r.credit_note_nomor} · {formatTanggal(r.tgl)} · {r.alasan}</span><span className="tabular-nums">{formatRupiah(Number(r.total))}</span>{r.status === "batal" && <Lencana nada="crit">Batal</Lencana>}</div>
              {admin && r.status === "aktif" && <FormBatalRetur id={r.id} invoiceId={f.id} />}
            </li>))}</ul></Kartu></section>
      )}
      {admin && !batal && <FormBatalFaktur id={f.id} />}
    </div>
  );
}

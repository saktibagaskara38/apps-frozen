import { SaranRestok } from "@/components/pembelian/saran-restok";
import { ambilSaranRestok } from "@/lib/pembelian/saran-data";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { KeadaanKosong, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatTanggal } from "@/lib/format";
import { STATUS_PENERIMAAN, STATUS_PO } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pembelian" };

export default async function Pembelian({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "po" } = await searchParams;
  const sesi = await ambilSesi();
  if (sesi.peran === "sales") notFound();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const supabase = await createClient();
  const tab = t === "terima" ? "terima" : "po";
  const [po, terima] = await Promise.all([
    tab === "po" ? supabase.from("purchase_orders").select("id, nomor, tgl, status, suppliers(nama)").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: null }),
    tab === "terima" ? supabase.from("goods_receipts").select("id, nomor, tgl, status, suppliers(nama)").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: null }),
  ]);
  const saranData = admin && tab === "po" ? await ambilSaranRestok() : null;
  const tabKelas = (a: boolean) => `inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium ${a ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pembelian</h1>
        <div className="flex flex-wrap gap-2">
          {admin && <Link href="/pembelian/po/baru" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium"><Plus size={16} aria-hidden /> PO baru</Link>}
          {sesi.peran !== "keuangan" && <Link href="/pembelian/penerimaan/baru" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-ink"><Plus size={16} aria-hidden /> Terima barang</Link>}
        </div>
      </div>
      <nav aria-label="Jenis dokumen" className="flex border-b border-line">
        <Link href="/pembelian" aria-current={tab === "po" ? "page" : undefined} className={tabKelas(tab === "po")}>Pesanan (PO)</Link>
        <Link href="/pembelian?t=terima" aria-current={tab === "terima" ? "page" : undefined} className={tabKelas(tab === "terima")}>Penerimaan</Link>
      </nav>
      {saranData && <SaranRestok saran={saranData.saran} pemasok={saranData.pemasok} satuan={saranData.satuan} />}
      {tab === "po" ? (
        !po.data?.length ? <KeadaanKosong judul="Belum ada pesanan pembelian" petunjuk="Buat PO untuk memesan barang ke pemasok, atau langsung catat penerimaan barang." /> : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {po.data.map((d) => { const st = STATUS_PO[d.status]; return (
              <li key={d.id}><Link href={`/pembelian/po/${d.id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{d.nomor ?? "(draft)"}</span><span className="text-xs text-muted">{d.suppliers?.nama} · {formatTanggal(d.tgl)}</span></span>
                {st && <Lencana nada={st.nada}>{st.label}</Lencana>}</Link></li>); })}
          </ul>)
      ) : (
        !terima.data?.length ? <KeadaanKosong judul="Belum ada penerimaan barang" petunjuk="Catat barang yang datang: batch, kedaluwarsa, suhu, dan berat karton." /> : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {terima.data.map((d) => { const st = STATUS_PENERIMAAN[d.status]; return (
              <li key={d.id}><Link href={`/pembelian/penerimaan/${d.id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{d.nomor ?? "(draft)"}</span><span className="text-xs text-muted">{d.suppliers?.nama} · {formatTanggal(d.tgl)}</span></span>
                {st && <Lencana nada={st.nada}>{st.label}</Lencana>}</Link></li>); })}
          </ul>)
      )}
    </div>
  );
}

import Link from "next/link";
import { Plus } from "lucide-react";
import { KeadaanKosong, Lencana } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { STATUS_ORDER } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Penjualan" };

export default async function Penjualan({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "order" } = await searchParams;
  const sesi = await ambilSesi();
  const bolehOrder = ["owner", "admin", "sales"].includes(sesi.peran);
  const bolehFaktur = sesi.peran !== "gudang";
  const tab = t === "faktur" && bolehFaktur ? "faktur" : "order";
  const supabase = await createClient();
  const [order, faktur] = await Promise.all([
    tab === "order" ? supabase.from("sales_orders").select("id, nomor, tgl, status, flag_kredit, customers(nama)").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: null }),
    tab === "faktur" ? supabase.from("v_invoice_balance").select("invoice_id, nomor, tgl, jatuh_tempo, total, sisa, status, hari_terlambat, customer_id").order("tgl", { ascending: false }).limit(100) : Promise.resolve({ data: null }),
  ]);
  const idPel = [...new Set((faktur.data ?? []).map((f) => f.customer_id).filter((x): x is string => !!x))];
  const { data: pel } = idPel.length ? await supabase.from("customers").select("id, nama").in("id", idPel) : { data: [] };
  const namaPel = new Map((pel ?? []).map((p) => [p.id, p.nama]));
  const tabKelas = (a: boolean) => `inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium ${a ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Penjualan</h1>
        {bolehOrder && <Link href="/penjualan/order/baru" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-ink"><Plus size={16} aria-hidden /> Order baru</Link>}
      </div>
      <nav aria-label="Jenis dokumen" className="flex border-b border-line">
        <Link href="/penjualan" aria-current={tab === "order" ? "page" : undefined} className={tabKelas(tab === "order")}>Order</Link>
        {bolehFaktur && <Link href="/penjualan?t=faktur" aria-current={tab === "faktur" ? "page" : undefined} className={tabKelas(tab === "faktur")}>Faktur</Link>}
      </nav>
      {tab === "order" ? (
        !order.data?.length ? <KeadaanKosong judul="Belum ada order" petunjuk="Order dibuat oleh sales atau admin, lalu disiapkan gudang dan difakturkan." aksi={bolehOrder ? <Link href="/penjualan/order/baru" className="font-medium text-accent underline">Buat order pertama</Link> : undefined} /> : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {order.data.map((d) => { const st = STATUS_ORDER[d.status]; return (
              <li key={d.id}><Link href={`/penjualan/order/${d.id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{d.nomor ?? "(draft)"} · {d.customers?.nama}</span><span className="text-xs text-muted">{formatTanggal(d.tgl)}</span></span>
                {d.flag_kredit && <Lencana nada="warn">Tinjau kredit</Lencana>}
                {st && <Lencana nada={st.nada}>{st.label}</Lencana>}</Link></li>); })}
          </ul>)
      ) : (
        !faktur.data?.length ? <KeadaanKosong judul="Belum ada faktur" petunjuk="Faktur terbit dari surat jalan setelah barang di-picking." /> : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {faktur.data.map((d) => { const lunas = Number(d.sisa) <= 0; return (
              <li key={d.invoice_id}><Link href={`/penjualan/faktur/${d.invoice_id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-40"><span className="block font-medium">{d.nomor} · {namaPel.get(d.customer_id ?? "") ?? "-"}</span><span className="text-xs text-muted">{formatTanggal(d.tgl ?? "")} · jatuh tempo {formatTanggal(d.jatuh_tempo ?? "")}</span></span>
                <span className="text-sm tabular-nums">{formatRupiah(Number(d.total))}</span>
                {lunas ? <Lencana nada="ok">Lunas</Lencana> : Number(d.hari_terlambat) > 0 ? <Lencana nada="crit">Terlambat {String(d.hari_terlambat)} hari · sisa {formatRupiah(Number(d.sisa))}</Lencana> : <Lencana nada="info">Sisa {formatRupiah(Number(d.sisa))}</Lencana>}
</Link></li>); })}
          </ul>)
      )}
    </div>
  );
}

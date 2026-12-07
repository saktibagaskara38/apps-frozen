import Link from "next/link";
import { IkonNavigasi } from "@/components/shell/ikon-nav";
import { Kartu } from "@/components/ui/kartu";
import { NAMA_PERAN, navUntuk } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah } from "@/lib/format";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Beranda" };

type Angka = { label: string; nilai: string; href: string; nada?: "crit" | "warn"; petunjuk?: string };

function Ringkasan({ item }: { item: Angka }) {
  const warna = item.nada === "crit" ? "text-crit" : item.nada === "warn" ? "text-warn" : "text-ink";
  return (
    <Link href={item.href} className="block">
      <Kartu className="h-full p-4 hover:border-accent">
        <p className="text-sm text-muted">{item.label}</p>
        <p className={`text-2xl font-semibold tabular-nums ${warna}`}>{item.nilai}</p>
        {item.petunjuk && <p className="text-xs text-muted">{item.petunjuk}</p>}
      </Kartu>
    </Link>
  );
}

export default async function Beranda() {
  const sesi = await ambilSesi();
  const supabase = await createClient();
  const pintasan = navUntuk(sesi.peran).filter((i) => i.href !== "/");
  const { data: usaha } = await supabase.from("settings").select("timezone").maybeSingle();
  const hariIni = hariIniDi(usaha?.timezone);
  const awalBulan = `${hariIni.slice(0, 8)}01`;
  const keuangan = ["owner", "admin", "keuangan"].includes(sesi.peran);
  const lihatStok = sesi.peran !== "sales";

  const [stok, order, laba, aging] = await Promise.all([
    lihatStok ? supabase.from("v_stock_product").select("di_bawah_minimum, batch_kuning, batch_merah").eq("aktif", true) : Promise.resolve({ data: null }),
    supabase.from("sales_orders").select("status").in("status", ["draft", "menunggu_persetujuan", "disetujui"]),
    keuangan ? supabase.from("v_sales_profit").select("tgl, omzet").gte("tgl", awalBulan).lte("tgl", hariIni).limit(5000) : Promise.resolve({ data: null }),
    sesi.peran === "gudang" ? Promise.resolve({ data: null }) : supabase.from("v_receivable_aging").select("hari_0_7, hari_8_14, hari_15_30, hari_di_atas_30, total_sisa"),
  ]);

  const kartu: Angka[] = [];
  if (keuangan && laba.data) {
    const hariIniOmzet = laba.data.filter((r) => r.tgl === hariIni).reduce((a, r) => a + Number(r.omzet), 0);
    const bulanOmzet = laba.data.reduce((a, r) => a + Number(r.omzet), 0);
    kartu.push({ label: "Omzet hari ini", nilai: formatRupiah(hariIniOmzet), href: "/penjualan?t=faktur" }, { label: "Omzet bulan ini", nilai: formatRupiah(bulanOmzet), href: "/laporan" });
  }
  if (aging.data) {
    const lewat = aging.data.reduce((a, r) => a + Number(r.hari_0_7) + Number(r.hari_8_14) + Number(r.hari_15_30) + Number(r.hari_di_atas_30), 0);
    const total = aging.data.reduce((a, r) => a + Number(r.total_sisa), 0);
    kartu.push({ label: "Piutang lewat jatuh tempo", nilai: formatRupiah(lewat), href: "/piutang", nada: lewat > 0 ? "crit" : undefined, petunjuk: `Total piutang ${formatRupiah(total)}` });
  }
  if (stok.data) {
    const min = stok.data.filter((r) => r.di_bawah_minimum).length;
    const kuning = stok.data.reduce((a, r) => a + Number(r.batch_kuning ?? 0), 0);
    const merah = stok.data.reduce((a, r) => a + Number(r.batch_merah ?? 0), 0);
    kartu.push({ label: "Stok di bawah minimum", nilai: `${min} produk`, href: "/stok?f=minimum", nada: min > 0 ? "warn" : undefined },
      { label: "Batch segera dijual", nilai: String(kuning), href: "/stok?f=umur", nada: kuning > 0 ? "warn" : undefined, petunjuk: "Mendekati kedaluwarsa" },
      { label: "Batch hampir/lewat kedaluwarsa", nilai: String(merah), href: "/stok?f=umur", nada: merah > 0 ? "crit" : undefined });
  }
  const butuh = (order.data ?? []).filter((o) => o.status === "disetujui").length;
  const tunggu = (order.data ?? []).filter((o) => o.status === "menunggu_persetujuan").length;
  kartu.push({ label: sesi.peran === "sales" ? "Order saya belum disiapkan" : "Pesanan menunggu dikirim", nilai: String(butuh), href: "/penjualan" });
  if (tunggu > 0 && sesi.peran !== "gudang") kartu.push({ label: "Menunggu persetujuan kredit", nilai: String(tunggu), href: "/penjualan", nada: "warn" });

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-2xl font-semibold">Halo, {sesi.nama}</h2>
        <p className="text-muted">Masuk sebagai {NAMA_PERAN[sesi.peran]}.</p>
      </section>
      <section aria-label="Ringkasan"><ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">{kartu.map((k) => <li key={k.label}><Ringkasan item={k} /></li>)}</ul></section>
      <section aria-label="Pintasan">
        <h2 className="mb-2 text-lg font-semibold">Pintasan</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {pintasan.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="block">
                <Kartu className="flex min-h-20 items-center gap-3 p-4 hover:border-accent">
                  <span className="text-accent"><IkonNavigasi nama={i.ikon} size={24} /></span>
                  <span className="font-medium">{i.label}</span>
                </Kartu>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

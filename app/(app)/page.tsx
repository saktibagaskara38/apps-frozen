import Link from "next/link";
import { Banknote, ChartColumn, ChevronRight, ClipboardList, Clock, Package, PackageCheck, Receipt, ShieldCheck, ShoppingCart, Snowflake, ThermometerSnowflake, TrendingUp, Truck, TriangleAlert, Wallet } from "lucide-react";
import { SaranRestok } from "@/components/pembelian/saran-restok";
import { ambilSaranRestok } from "@/lib/pembelian/saran-data";
import { AjakanPasang } from "@/components/pwa/ajakan-pasang";
import { KartuKpi, PanelBeranda, type NadaKpi } from "@/components/beranda/kpi";
import { Donat, GrafikArea, WARNA_LEGENDA } from "@/components/ui/grafik";
import { Lencana } from "@/components/ui/kartu";
import { deretHarian, kelompokAging, perubahanPersen, rupiahRingkas, tambahHari } from "@/lib/beranda/ringkasan";
import { aksiCepat } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { LEVEL_UMUR } from "@/lib/format/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Beranda" };

const IKON = 18;

export default async function Beranda() {
  const sesi = await ambilSesi();
  const supabase = await createClient();
  const { data: usaha } = await supabase.from("settings").select("timezone").maybeSingle();
  const hariIni = hariIniDi(usaha?.timezone);
  const awalBulan = `${hariIni.slice(0, 8)}01`;
  const awalData = awalBulan < tambahHari(hariIni, -27) ? awalBulan : tambahHari(hariIni, -27);
  const keuangan = ["owner", "admin", "keuangan"].includes(sesi.peran);
  const lihatStok = sesi.peran !== "sales";
  const lihatPiutang = sesi.peran !== "gudang";

  const saranRestok = sesi.peran === "owner" || sesi.peran === "admin" ? await ambilSaranRestok() : null;
  const [stok, order, selesai, laba, aging, batch] = await Promise.all([
    lihatStok ? supabase.from("v_stock_product").select("di_bawah_minimum, batch_kuning, batch_merah").eq("aktif", true) : Promise.resolve({ data: null }),
    supabase.from("sales_orders").select("status").in("status", ["draft", "menunggu_persetujuan", "disetujui", "dipick"]),
    supabase.from("sales_orders").select("id", { count: "exact", head: true }).eq("status", "selesai").gte("tgl", tambahHari(hariIni, -29)),
    keuangan ? supabase.from("v_sales_profit").select("tgl, omzet, hpp").gte("tgl", awalData).lte("tgl", hariIni).limit(5000) : Promise.resolve({ data: null }),
    lihatPiutang ? supabase.from("v_receivable_aging").select("belum_jatuh_tempo, hari_0_7, hari_8_14, hari_15_30, hari_di_atas_30, total_sisa") : Promise.resolve({ data: null }),
    lihatStok ? supabase.from("v_expiring_batches").select("produk, nomor_batch, tgl_kedaluwarsa, sisa_hari, level_umur").order("tgl_kedaluwarsa").limit(5) : Promise.resolve({ data: null }),
  ]);

  // ---- Kartu ringkasan
  const kartu: React.ReactNode[] = [];
  let labaBulan = 0, omzetBulan = 0;
  let seri: ReturnType<typeof deretHarian> = [];
  let seriLalu: ReturnType<typeof deretHarian> = [];
  if (keuangan && laba.data) {
    const sekarang = deretHarian(laba.data, hariIni, 14);
    const sebelumnya = deretHarian(laba.data, tambahHari(hariIni, -14), 14);
    seri = sekarang;
    seriLalu = sebelumnya;
    const hariIniOmzet = sekarang.at(-1)?.nilai ?? 0, kemarin = sekarang.at(-2)?.nilai ?? 0;
    const bulanOmzet = laba.data.filter((r) => r.tgl && r.tgl >= awalBulan).reduce((a, r) => a + Number(r.omzet), 0);
    labaBulan = laba.data.filter((r) => r.tgl && r.tgl >= awalBulan).reduce((a, r) => a + Number(r.omzet) - Number(r.hpp ?? 0), 0);
    omzetBulan = bulanOmzet;
    const p = perubahanPersen(hariIniOmzet, kemarin);
    kartu.push(
      <KartuKpi key="hari" href="/penjualan?t=faktur" label="Omzet hari ini" nilai={rupiahRingkas(hariIniOmzet)} ikon={<TrendingUp size={IKON} aria-hidden />} spark={sekarang.map((s) => s.nilai)}
        tren={p == null ? undefined : { teks: `${p >= 0 ? "+" : ""}${p}% vs kemarin`, nada: p >= 0 ? "ok" : "crit" }} />,
      <KartuKpi key="bulan" href="/laporan" label="Omzet bulan ini" nilai={rupiahRingkas(bulanOmzet)} ikon={<ChartColumn size={IKON} aria-hidden />} catatan={`Sejak ${formatTanggal(awalBulan)}`}
        spark={sekarang.map((s) => s.nilai)} />,
    );
  }
  let totalPiutang = 0, piutangLewat = 0;
  if (aging.data) {
    const lewat = aging.data.reduce((a, r) => a + Number(r.hari_0_7) + Number(r.hari_8_14) + Number(r.hari_15_30) + Number(r.hari_di_atas_30), 0);
    piutangLewat = lewat;
    totalPiutang = aging.data.reduce((a, r) => a + Number(r.total_sisa), 0);
    kartu.push(<KartuKpi key="piutang" href="/piutang" label="Piutang lewat jatuh tempo" nilai={rupiahRingkas(lewat)} nada={lewat > 0 ? "crit" : "normal"} ikon={<Receipt size={IKON} aria-hidden />} catatan={`Total piutang ${formatRupiah(totalPiutang)}`} />);
  }
  let adaBatchMerah = 0, adaBatchKuning = 0, produkMin = 0;
  if (stok.data) {
    produkMin = stok.data.filter((r) => r.di_bawah_minimum).length;
    adaBatchKuning = stok.data.reduce((a, r) => a + Number(r.batch_kuning ?? 0), 0);
    adaBatchMerah = stok.data.reduce((a, r) => a + Number(r.batch_merah ?? 0), 0);
    const nada: NadaKpi = adaBatchMerah > 0 ? "crit" : produkMin + adaBatchKuning > 0 ? "warn" : "normal";
    kartu.push(<KartuKpi key="stok" href="/stok?f=minimum" label="Stok perlu perhatian" nilai={`${produkMin + adaBatchKuning + adaBatchMerah}`} nada={nada} ikon={<Snowflake size={IKON} aria-hidden />}
      catatan={`${produkMin} di bawah minimum · ${adaBatchKuning} segera dijual · ${adaBatchMerah} hampir kedaluwarsa`} />);
  }
  const status = (s: string) => (order.data ?? []).filter((o) => o.status === s).length;
  const butuh = status("disetujui"), tunggu = status("menunggu_persetujuan");
  kartu.push(<KartuKpi key="order" href="/penjualan" label={sesi.peran === "sales" ? "Order saya belum disiapkan" : "Pesanan menunggu dikirim"} nilai={String(butuh)} ikon={<ClipboardList size={IKON} aria-hidden />}
    nada={tunggu > 0 && sesi.peran !== "gudang" ? "warn" : "normal"} catatan={tunggu > 0 && sesi.peran !== "gudang" ? `${tunggu} menunggu persetujuan kredit` : "Siap di-picking"} />);

  // ---- Alur order
  const alur = [
    { label: "Draft", n: status("draft") }, { label: "Menunggu persetujuan", n: tunggu, nada: "bg-warn" },
    { label: "Siap di-picking", n: butuh, nada: "bg-accent" }, { label: "Sudah di-picking", n: status("dipick"), nada: "bg-accent" },
    { label: "Selesai 30 hari", n: selesai.count ?? 0, nada: "bg-ok" },
  ];
  const maksAlur = Math.max(1, ...alur.map((a) => a.n));
  const kelompok = aging.data ? kelompokAging(aging.data) : [];

  // ---- Perlu perhatian (urut dari yang paling mendesak)
  type Perhatian = { ikon: React.ReactNode; nada: "crit" | "warn"; judul: string; sub: string; href: string };
  const perhatian: Perhatian[] = [];
  if (lihatStok) {
    if (adaBatchMerah) perhatian.push({ ikon: <ThermometerSnowflake size={20} aria-hidden />, nada: "crit", judul: `${adaBatchMerah} batch hampir kedaluwarsa`, sub: "Jual dulu (FEFO)", href: "/stok?f=umur" });
    if (produkMin) perhatian.push({ ikon: <Package size={20} aria-hidden />, nada: "warn", judul: `${produkMin} produk di bawah minimum`, sub: "Perlu restok", href: "/stok?f=minimum" });
    if (adaBatchKuning) perhatian.push({ ikon: <Clock size={20} aria-hidden />, nada: "warn", judul: `${adaBatchKuning} batch segera dijual`, sub: "Umur mendekati batas", href: "/stok?f=umur" });
  }
  if (lihatPiutang && piutangLewat > 0) perhatian.push({ ikon: <Wallet size={20} aria-hidden />, nada: "crit", judul: `${rupiahRingkas(piutangLewat)} lewat jatuh tempo`, sub: "Kirim pengingat WA", href: "/piutang" });
  if (["owner", "admin"].includes(sesi.peran) && tunggu > 0) perhatian.push({ ikon: <ShieldCheck size={20} aria-hidden />, nada: "warn", judul: `${tunggu} order butuh persetujuan`, sub: "Limit kredit terlewati", href: "/penjualan" });

  // ---- Pintasan cepat
  const IKON_TILE = { order: ShoppingCart, terima: Truck, bayar: Banknote, biaya: Wallet };
  const tile = [
    ...aksiCepat(sesi.peran).filter((a) => a.ikon === "order"),
    ...(["owner", "admin", "gudang"].includes(sesi.peran) ? [{ href: "/penjualan", label: "Picking", ikon: "picking" as const }] : []),
    ...aksiCepat(sesi.peran).filter((a) => a.ikon === "bayar" || a.ikon === "terima"),
  ].slice(0, 4);
  const depan = sesi.nama.split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <h1 className="text-[27px] font-extrabold leading-[1.18] tracking-tight sm:hidden">
        Pantau usaha<br />dalam <em className="relative not-italic text-accent-t after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[5px] after:rounded-full after:bg-orange/40">satu layar</em>
      </h1>
      <h2 className="hidden text-2xl font-bold tracking-tight sm:block">Halo, {depan}</h2>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <section aria-label="Ringkasan utama" className="relative overflow-hidden rounded-[36px] border border-white/30 bg-gradient-to-br from-[#26795f] to-[#0e3c2e] p-5 text-white shadow-[0_26px_46px_-22px_rgba(14,60,46,.9),inset_0_1.5px_0_rgba(255,255,255,.35)]">
            <span aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-56 rounded-full border border-white/20" />
            <span aria-hidden className="pointer-events-none absolute -right-4 -top-10 size-36 rounded-full border border-orange/40" />
            {keuangan ? (
              <>
                <p className="text-sm opacity-80">Omzet bulan ini</p>
                <p className="my-1 text-[34px] font-extrabold leading-tight tracking-tight tabular-nums">{formatRupiah(omzetBulan)}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] opacity-95">
                  <span className="inline-flex items-center gap-1.5"><TrendingUp size={14} aria-hidden />Laba kotor <b>{rupiahRingkas(labaBulan)}</b></span>
                  <span className="inline-flex items-center gap-1.5"><Wallet size={14} aria-hidden />Piutang <b>{rupiahRingkas(totalPiutang)}</b></span>
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Link href="/laporan" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-orange px-3 text-sm font-bold text-orange-ink shadow-[0_12px_22px_-12px_rgba(242,140,27,.9)]"><ChartColumn size={18} aria-hidden />Laporan</Link>
                  <Link href="/piutang" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 text-sm font-semibold backdrop-blur"><Wallet size={18} aria-hidden />Piutang</Link>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm opacity-80">Order menunggu dikirim</p>
                <p className="my-1 text-[34px] font-extrabold leading-tight tracking-tight tabular-nums">{butuh + status("dipick")}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] opacity-95">
                  <span className="inline-flex items-center gap-1.5"><PackageCheck size={14} aria-hidden />Siap picking <b>{butuh}</b></span>
                  <span className="inline-flex items-center gap-1.5"><Truck size={14} aria-hidden />Sudah di-picking <b>{status("dipick")}</b></span>
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Link href="/penjualan" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-orange px-3 text-sm font-bold text-orange-ink shadow-[0_12px_22px_-12px_rgba(242,140,27,.9)]"><ShoppingCart size={18} aria-hidden />Penjualan</Link>
                  {lihatStok && <Link href="/stok" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 text-sm font-semibold backdrop-blur"><Snowflake size={18} aria-hidden />Stok</Link>}
                </div>
              </>
            )}
          </section>

          {tile.length > 0 && (
            <ul aria-label="Pintasan cepat" className="grid grid-cols-4 gap-2.5">
              {tile.map((t, i) => { const Ikon = t.ikon === "picking" ? PackageCheck : IKON_TILE[t.ikon]; return (
                <li key={t.label}>
                  <Link href={t.href} className="kaca flex h-full flex-col items-center gap-2 rounded-[28px] px-1 py-3 text-center text-[11.5px] font-semibold leading-tight transition-transform hover:-translate-y-0.5">
                    <span aria-hidden className={`grid size-11 place-items-center rounded-[15px] ${i === 0 && t.ikon === "order" ? "bg-orange text-orange-ink" : "bg-accent-soft text-accent-t"}`}><Ikon size={22} strokeWidth={1.75} /></span>
                    {t.label}
                  </Link>
                </li>); })}
            </ul>
          )}
          {sesi.peranAsli === "owner" && <AjakanPasang />}
        </div>

        <div className="min-w-0 space-y-4">
          <section aria-labelledby="perhatian-judul" className="space-y-2.5">
            <h2 id="perhatian-judul" className="text-lg font-bold tracking-tight">Perlu perhatian</h2>
            {perhatian.length === 0 ? (
              <p className="kaca flex items-center gap-3 rounded-[28px] p-4 text-sm text-muted"><ShieldCheck size={20} aria-hidden className="text-ok" /> Semua aman. Tidak ada yang perlu ditindak sekarang.</p>
            ) : (
              <ul className="space-y-2">
                {perhatian.map((p) => (
                  <li key={p.judul}>
                    <Link href={p.href} className="kaca grid grid-cols-[42px_1fr_18px] items-center gap-x-3 rounded-[28px] px-3.5 py-3 transition-transform hover:translate-x-0.5">
                      <span aria-hidden className={`row-span-2 grid size-[42px] place-items-center rounded-[14px] ${p.nada === "crit" ? "bg-crit-bg text-crit" : "bg-warn-bg text-warn"}`}>{p.ikon}</span>
                      <b className="text-sm font-semibold leading-snug">{p.judul}</b>
                      <ChevronRight size={16} aria-hidden className="row-span-2 text-muted" />
                      <small className="col-start-2 text-xs text-muted">{p.sub}</small>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {saranRestok && <SaranRestok ringkas saran={saranRestok.saran} pemasok={saranRestok.pemasok} satuan={saranRestok.satuan} />}
        </div>
      </div>

      <h2 className="text-lg font-bold tracking-tight">Ringkasan</h2>
      <section aria-label="Ringkasan"><ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">{kartu.map((k, i) => <li key={i} className="min-w-0">{k}</li>)}</ul></section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {seri.length > 0 && (
          <PanelBeranda className="lg:col-span-8" judul="Tren omzet 14 hari" sub="Garis putus-putus: 14 hari sebelumnya"
            aksi={<Link href="/laporan" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-t hover:underline">Lihat laporan</Link>}>
            <GrafikArea judul="Omzet harian 14 hari terakhir" format={rupiahRingkas}
              seri={seri.map((s, i) => ({ label: s.tgl.slice(8), nilai: s.nilai, pembanding: seriLalu[i]?.nilai ?? 0 }))} />
          </PanelBeranda>
        )}
        <PanelBeranda className={seri.length > 0 ? "lg:col-span-4" : "lg:col-span-6"} judul="Alur order" sub="Yang harus ditindak">
          <ul className="space-y-1 px-3 pb-4 pt-2">
            {alur.map((a) => (
              <li key={a.label}>
                <Link href="/penjualan" className="block rounded-xl px-2 py-2 hover:bg-hover">
                  <span className="flex justify-between gap-2 text-sm"><span className="font-medium">{a.label}</span><span className="tabular-nums text-muted">{a.n} order</span></span>
                  <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-mute-bg"><span className={`block h-full rounded-full ${a.nada ?? "bg-muted"}`} style={{ width: `${a.n ? Math.max(6, Math.round((a.n / maksAlur) * 100)) : 0}%` }} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </PanelBeranda>

        {aging.data && (
          <PanelBeranda className="lg:col-span-4" judul="Umur piutang" sub={`Total ${formatRupiah(totalPiutang)}`}
            aksi={<Link href="/piutang" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-t hover:underline">Buka</Link>}>
            <div className="flex flex-wrap items-center gap-5 px-5 pb-5 pt-2">
              <Donat item={kelompok} label="Komposisi piutang menurut umur" tengah={rupiahRingkas(totalPiutang)} sub="piutang" />
              <ul className="min-w-36 flex-1 space-y-2.5 text-sm">
                {kelompok.map((k, i) => (
                  <li key={k.label} className="flex items-center gap-2"><span aria-hidden className={`size-2.5 shrink-0 rounded-[3px] ${WARNA_LEGENDA[i]}`} /><span className="flex-1 text-muted">{k.label}</span><span className="font-semibold tabular-nums">{rupiahRingkas(k.nilai)}</span></li>
                ))}
              </ul>
            </div>
          </PanelBeranda>
        )}

        {batch.data && (
          <PanelBeranda className="lg:col-span-4" judul="Batch paling dekat kedaluwarsa" sub="Jual yang paling cepat habis umurnya"
            aksi={<Link href="/stok?f=umur" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-t hover:underline">Semua</Link>}>
            {batch.data.length === 0 ? (
              <p className="flex items-center gap-2 px-5 pb-5 pt-2 text-sm text-muted"><TriangleAlert size={16} aria-hidden /> Tidak ada batch yang mendekati kedaluwarsa.</p>
            ) : (
              <ul className="px-3 pb-3 pt-1">
                {batch.data.map((b) => { const l = LEVEL_UMUR[b.level_umur ?? ""]; return (
                  <li key={`${b.produk}-${b.nomor_batch}`}>
                    <Link href="/stok?f=umur" className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 rounded-xl px-2 py-2.5 hover:bg-hover">
                      <span className="min-w-0"><span className="block break-words text-sm font-semibold">{b.produk}</span><span className="block text-xs text-muted">Batch {b.nomor_batch} · {formatTanggal(b.tgl_kedaluwarsa ?? "")} ({b.sisa_hari} hari)</span></span>
                      {l && <Lencana nada={l.nada}>{l.label}</Lencana>}
                    </Link>
                  </li>); })}
              </ul>
            )}
          </PanelBeranda>
        )}

      </div>
    </div>
  );
}

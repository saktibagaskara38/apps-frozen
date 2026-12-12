import type { SupabaseClient } from "@supabase/supabase-js";
import { formatRupiah, formatTanggal } from "@/lib/format";

export const JENIS_LAPORAN = [
  { kode: "laba-rugi", nama: "Laba rugi bulanan", pakaiTanggal: true },
  { kode: "produk", nama: "Laba per produk", pakaiTanggal: true },
  { kode: "pelanggan", nama: "Laba per pelanggan", pakaiTanggal: true },
  { kode: "aging", nama: "Aging piutang", pakaiTanggal: false },
  { kode: "nilai-stok", nama: "Nilai stok", pakaiTanggal: false },
  { kode: "kedaluwarsa", nama: "Batch hampir kedaluwarsa", pakaiTanggal: false },
  { kode: "pph", nama: "Rekap PPh final", pakaiTanggal: true },
  { kode: "stok-belum-tercatat", nama: "Stok belum tercatat", pakaiTanggal: true },
  { kode: "harga-diubah", nama: "Harga diubah", pakaiTanggal: true },
  { kode: "kendaraan", nama: "Biaya kendaraan", pakaiTanggal: true },
  { kode: "gaji-prive", nama: "Gaji dan prive", pakaiTanggal: true },
  { kode: "jasa", nama: "Sewa dan ekspedisi", pakaiTanggal: true },
] as const;
export type KodeLaporan = (typeof JENIS_LAPORAN)[number]["kode"];
export const adalahLaporan = (k: string): k is KodeLaporan => JENIS_LAPORAN.some((j) => j.kode === k);

export type Kolom = { kunci: string; label: string; tipe: "teks" | "rupiah" | "angka" | "persen" | "tanggal" };
export type Tabel = { judul: string; kolom: Kolom[]; baris: Array<Record<string, string | number | null>>; catatan?: string; total?: Record<string, string | number | null> };

/** Nilai sel untuk layar. */
export function teksSel(k: Kolom, v: string | number | null | undefined): string {
  if (v == null || v === "") return "-";
  if (k.tipe === "rupiah") return formatRupiah(Number(v));
  if (k.tipe === "angka") return new Intl.NumberFormat("id-ID").format(Number(v));
  if (k.tipe === "persen") return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(Number(v))}%`;
  if (k.tipe === "tanggal") return formatTanggal(String(v));
  return String(v);
}
/** Nilai sel untuk CSV: angka mentah (bukan format), agar bisa dihitung di spreadsheet. */
export function teksCsv(k: Kolom, v: string | number | null | undefined): string {
  if (v == null) return "";
  return String(v);
}

export const rentangValid = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Ambil semua baris (Supabase membatasi 1000 baris per permintaan). */
export async function ambilSemua<T>(buat: (dari: number, sampai: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const hasil: T[] = [];
  for (let dari = 0; dari < 50_000; dari += 1000) {
    const { data, error } = await buat(dari, dari + 999);
    if (error) throw new Error("Gagal memuat data laporan");
    hasil.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  return hasil;
}

export type BarisLaba = { tgl: string; omzet: number; hpp: number };
export type BarisUang = { tgl: string; nilai: number };
export type BarisJasa = { tgl: string; pendapatan: number; biaya: number };

/** Ringkasan per bulan (YYYY-MM): penjualan bersih, HPP, laba kotor, biaya, kerugian, laba bersih. */
export function ringkasBulanan(laba: BarisLaba[], biaya: BarisUang[], rugi: BarisUang[], prive: BarisUang[] = [], jasa: BarisJasa[] = []): Array<Record<string, string | number>> {
  const peta = new Map<string, { penjualan: number; hpp: number; biaya: number; rugi: number; prive: number; pjasa: number; bjasa: number }>();
  const ambil = (tgl: string) => { const k = tgl.slice(0, 7); let v = peta.get(k); if (!v) { v = { penjualan: 0, hpp: 0, biaya: 0, rugi: 0, prive: 0, pjasa: 0, bjasa: 0 }; peta.set(k, v); } return v; };
  for (const r of laba) { const v = ambil(r.tgl); v.penjualan += r.omzet; v.hpp += r.hpp; }
  for (const r of biaya) ambil(r.tgl).biaya += r.nilai;
  for (const r of rugi) ambil(r.tgl).rugi += r.nilai;
  for (const r of prive) ambil(r.tgl).prive += r.nilai;
  for (const r of jasa) { const v = ambil(r.tgl); v.pjasa += r.pendapatan; v.bjasa += r.biaya; }
  return [...peta.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([bulan, v]) => ({
    bulan, penjualan: v.penjualan, hpp: v.hpp, laba_kotor: v.penjualan - v.hpp, biaya: v.biaya, kerugian: v.rugi, pendapatan_jasa: v.pjasa, biaya_jasa: v.bjasa, laba_bersih: v.penjualan - v.hpp + v.pjasa - v.bjasa - v.biaya - v.rugi, prive: v.prive,
  }));
}

/** PPh final = omzet bruto × permil / 1000, dibulatkan ke rupiah terdekat (setengah naik). */
export const hitungPph = (omzet: number, permil: number) => Math.floor((omzet * permil + 500) / 1000);

/** Kategori biaya berjenis prive (ambilan owner). */
const adalahPrive = (k: { jenis: string } | Array<{ jenis: string }> | null): boolean => (Array.isArray(k) ? k[0]?.jenis : k?.jenis) === "prive";

const jumlahkan = (baris: Array<Record<string, string | number | null>>, kunci: string) => baris.reduce((a, b) => a + Number(b[kunci] ?? 0), 0);

export async function bangunLaporan(sb: SupabaseClient, kode: KodeLaporan, dari: string, sampai: string): Promise<Tabel> {
  if (kode === "laba-rugi" || kode === "pph") {
    const [laba, biaya, rugi, jasa, { data: usaha }] = await Promise.all([
      ambilSemua<{ tgl: string; omzet: number; hpp: number }>((a, b) => sb.from("v_sales_profit").select("tgl, omzet, hpp").gte("tgl", dari).lte("tgl", sampai).order("tgl").range(a, b)),
      ambilSemua<{ tgl: string; jumlah: number; expense_categories: { jenis: string } | Array<{ jenis: string }> | null }>((a, b) => sb.from("expenses").select("tgl, jumlah, expense_categories(jenis)").eq("status", "aktif").gte("tgl", dari).lte("tgl", sampai).order("tgl").range(a, b)),
      ambilSemua<{ tgl: string; nilai_rugi: number }>((a, b) => sb.from("v_stock_losses").select("tgl, nilai_rugi").gte("tgl", dari).lte("tgl", sampai).order("tgl").range(a, b)),
      ambilSemua<{ tgl: string; pendapatan: number; biaya_langsung: number }>((a, b) => sb.from("v_service_profit").select("tgl, pendapatan, biaya_langsung").gte("tgl", dari).lte("tgl", sampai).order("tgl").range(a, b)),
      sb.from("settings").select("is_pkp, tarif_pph_final_permil").maybeSingle(),
    ]);
    const bulanan = ringkasBulanan(laba.map((r) => ({ tgl: r.tgl, omzet: Number(r.omzet), hpp: Number(r.hpp) })), biaya.filter((r) => !adalahPrive(r.expense_categories)).map((r) => ({ tgl: r.tgl, nilai: Number(r.jumlah) })), rugi.map((r) => ({ tgl: r.tgl, nilai: Number(r.nilai_rugi) })), biaya.filter((r) => adalahPrive(r.expense_categories)).map((r) => ({ tgl: r.tgl, nilai: Number(r.jumlah) })), jasa.map((r) => ({ tgl: r.tgl, pendapatan: Number(r.pendapatan), biaya: Number(r.biaya_langsung) })));
    if (kode === "laba-rugi") {
      const kolom: Kolom[] = [{ kunci: "bulan", label: "Bulan", tipe: "teks" }, { kunci: "penjualan", label: "Penjualan bersih", tipe: "rupiah" }, { kunci: "hpp", label: "HPP", tipe: "rupiah" },
        { kunci: "laba_kotor", label: "Laba kotor", tipe: "rupiah" }, { kunci: "pendapatan_jasa", label: "Pendapatan sewa dan ekspedisi", tipe: "rupiah" }, { kunci: "biaya_jasa", label: "Biaya langsung ekspedisi", tipe: "rupiah" }, { kunci: "biaya", label: "Biaya operasional", tipe: "rupiah" }, { kunci: "kerugian", label: "Kerugian kedaluwarsa dan susut", tipe: "rupiah" }, { kunci: "laba_bersih", label: "Laba bersih", tipe: "rupiah" }, { kunci: "prive", label: "Prive (di luar laba)", tipe: "rupiah" }];
      const total: Record<string, string | number> = { bulan: "Total" };
      for (const k of kolom.slice(1)) total[k.kunci] = jumlahkan(bulanan, k.kunci);
      return { judul: "Laba rugi bulanan", kolom, baris: bulanan, total, catatan: "Penjualan bersih = faktur terbit dikurangi retur, sebelum PPN. Biaya mengikuti tanggal biaya; kerugian dari barang dibuang dan selisih opname negatif. Pendapatan sewa dan ekspedisi diambil dari faktur jasa yang terbit; biaya langsung ekspedisi = uang jalan, BBM, fee, dan biaya lain per trip. Prive (ambilan owner) tidak dihitung sebagai biaya dan tidak mengurangi laba bersih; ditampilkan terpisah." };
    }
    const permil = usaha?.tarif_pph_final_permil ?? 5;
    const kolom: Kolom[] = [{ kunci: "bulan", label: "Bulan", tipe: "teks" }, { kunci: "omzet", label: "Omzet bruto", tipe: "rupiah" }, { kunci: "pph", label: `PPh final ${permil / 10}%`, tipe: "rupiah" }];
    const baris = bulanan.map((b) => ({ bulan: b.bulan as string, omzet: Number(b.penjualan) + Number(b.pendapatan_jasa), pph: hitungPph(Number(b.penjualan) + Number(b.pendapatan_jasa), permil) }));
    return { judul: "Rekap PPh final (pengingat)", kolom, baris, total: { bulan: "Total", omzet: jumlahkan(baris, "omzet"), pph: jumlahkan(baris, "pph") },
      catatan: usaha?.is_pkp ? "Usaha ini berstatus PKP: PPh final 0,5% tidak berlaku, PPN ada di faktur. Tabel ini hanya untuk perbandingan." : "Pengingat saja, bukan pelaporan pajak. Setor dan lapor sendiri atau lewat konsultan pajak." };
  }

  if (kode === "produk" || kode === "pelanggan") {
    const kunci = kode === "produk" ? "product_id" : "customer_id";
    const data = await ambilSemua<{ product_id: string; customer_id: string; omzet: number; hpp: number }>((a, b) => sb.from("v_sales_profit").select("product_id, customer_id, omzet, hpp").gte("tgl", dari).lte("tgl", sampai).order("tgl").range(a, b));
    const ids = [...new Set(data.map((d) => d[kunci]))];
    const { data: nama } = ids.length ? await sb.from(kode === "produk" ? "products" : "customers").select("id, nama").in("id", ids) : { data: [] };
    const peta = new Map(((nama ?? []) as Array<{ id: string; nama: string }>).map((n) => [n.id, n.nama]));
    const grup = new Map<string, { omzet: number; hpp: number }>();
    for (const d of data) { const g = grup.get(d[kunci]) ?? { omzet: 0, hpp: 0 }; g.omzet += Number(d.omzet); g.hpp += Number(d.hpp); grup.set(d[kunci], g); }
    const baris = [...grup.entries()].map(([id, g]) => ({ nama: peta.get(id) ?? "(tidak dikenal)", omzet: g.omzet, hpp: g.hpp, laba: g.omzet - g.hpp, margin: g.omzet > 0 ? ((g.omzet - g.hpp) / g.omzet) * 100 : 0 })).sort((a, b) => b.laba - a.laba);
    return { judul: kode === "produk" ? "Laba per produk" : "Laba per pelanggan",
      kolom: [{ kunci: "nama", label: kode === "produk" ? "Produk" : "Pelanggan", tipe: "teks" }, { kunci: "omzet", label: "Penjualan bersih", tipe: "rupiah" }, { kunci: "hpp", label: "HPP", tipe: "rupiah" }, { kunci: "laba", label: "Laba kotor", tipe: "rupiah" }, { kunci: "margin", label: "Margin", tipe: "persen" }],
      baris, total: { nama: "Total", omzet: jumlahkan(baris, "omzet"), hpp: jumlahkan(baris, "hpp"), laba: jumlahkan(baris, "laba") } };
  }

  if (kode === "aging") {
    const { data } = await sb.from("v_receivable_aging").select("*").order("total_sisa", { ascending: false });
    const baris = (data ?? []).map((d) => ({ pelanggan: d.pelanggan as string, belum: Number(d.belum_jatuh_tempo), h07: Number(d.hari_0_7), h814: Number(d.hari_8_14), h1530: Number(d.hari_15_30), h30: Number(d.hari_di_atas_30), total: Number(d.total_sisa) }));
    return { judul: "Aging piutang", kolom: [{ kunci: "pelanggan", label: "Pelanggan", tipe: "teks" }, { kunci: "belum", label: "Belum jatuh tempo", tipe: "rupiah" }, { kunci: "h07", label: "0–7 hari", tipe: "rupiah" }, { kunci: "h814", label: "8–14 hari", tipe: "rupiah" }, { kunci: "h1530", label: "15–30 hari", tipe: "rupiah" }, { kunci: "h30", label: ">30 hari", tipe: "rupiah" }, { kunci: "total", label: "Total", tipe: "rupiah" }],
      baris, total: { pelanggan: "Total", belum: jumlahkan(baris, "belum"), h07: jumlahkan(baris, "h07"), h814: jumlahkan(baris, "h814"), h1530: jumlahkan(baris, "h1530"), h30: jumlahkan(baris, "h30"), total: jumlahkan(baris, "total") }, catatan: "Posisi per hari ini." };
  }

  if (kode === "nilai-stok") {
    const [stok, { data: hpp }] = await Promise.all([
      ambilSemua<{ batch_id: string; produk: string; tracking: string; saldo_dasar: number; saldo_berat_gram: number }>((a, b) => sb.from("v_stock_balance").select("batch_id, produk, tracking, saldo_dasar, saldo_berat_gram").range(a, b)),
      sb.from("batch_costs").select("batch_id, hpp_per_unit"),
    ]);
    const h = new Map((hpp ?? []).map((x) => [x.batch_id, Number(x.hpp_per_unit)]));
    const grup = new Map<string, { qty: number; berat: number; nilai: number; kw: boolean }>();
    for (const s of stok) {
      const g = grup.get(s.produk) ?? { qty: 0, berat: 0, nilai: 0, kw: s.tracking === "catch_weight" };
      const unit = h.get(s.batch_id) ?? 0;
      g.qty += Number(s.saldo_dasar); g.berat += Number(s.saldo_berat_gram);
      g.nilai += g.kw ? Math.round((Number(s.saldo_berat_gram) * unit) / 1000) : Number(s.saldo_dasar) * unit;
      grup.set(s.produk, g);
    }
    const baris = [...grup.entries()].map(([produk, g]) => ({ produk, qty: g.qty, berat_kg: g.kw ? g.berat / 1000 : null, nilai: g.nilai })).sort((a, b) => b.nilai - a.nilai);
    return { judul: "Nilai stok", kolom: [{ kunci: "produk", label: "Produk", tipe: "teks" }, { kunci: "qty", label: "Jumlah (pack/karton)", tipe: "angka" }, { kunci: "berat_kg", label: "Berat (kg)", tipe: "angka" }, { kunci: "nilai", label: "Nilai (HPP)", tipe: "rupiah" }],
      baris, total: { produk: "Total", nilai: jumlahkan(baris, "nilai") }, catatan: "Nilai = saldo × HPP rata-rata tiap batch, termasuk stok karantina." };
  }

  if (kode === "stok-belum-tercatat") {
    const { data: usaha } = await sb.from("settings").select("timezone").maybeSingle();
    const ofset = usaha?.timezone === "Asia/Jayapura" ? "+09:00" : usaha?.timezone === "Asia/Makassar" ? "+08:00" : "+07:00";
    const akhir = new Date(`${sampai}T00:00:00Z`); akhir.setUTCDate(akhir.getUTCDate() + 1);
    const data = await ambilSemua<{ created_at: string; qty_dasar: number; berat_gram: number; nilai_jual: number; hpp_perkiraan: number; alasan: string; products: { nama: string; tracking: string } | Array<{ nama: string; tracking: string }> | null }>((a, b) =>
      sb.from("unrecorded_stock_log").select("created_at, qty_dasar, berat_gram, nilai_jual, hpp_perkiraan, alasan, products(nama, tracking)")
        .gte("created_at", `${dari}T00:00:00${ofset}`).lt("created_at", `${akhir.toISOString().slice(0, 10)}T00:00:00${ofset}`).order("created_at").range(a, b));
    const baris = data.map((d) => {
      const tgl = new Date(new Date(d.created_at).getTime() + Number(ofset.slice(0, 3)) * 3_600_000);
      const senin = new Date(tgl); senin.setUTCDate(senin.getUTCDate() - ((senin.getUTCDay() + 6) % 7));
      const pr = Array.isArray(d.products) ? d.products[0] : d.products;
      const kw = pr?.tracking === "catch_weight";
      return { minggu: senin.toISOString().slice(0, 10), tgl: tgl.toISOString().slice(0, 10), produk: pr?.nama ?? "-", qty: Number(d.qty_dasar), berat_kg: kw ? Number(d.berat_gram) / 1000 : null,
        nilai_jual: Number(d.nilai_jual), hpp: Number(d.hpp_perkiraan), alasan: d.alasan };
    }).sort((x, y) => y.tgl.localeCompare(x.tgl));
    return { judul: "Stok belum tercatat", kolom: [{ kunci: "minggu", label: "Minggu (mulai Senin)", tipe: "tanggal" }, { kunci: "tgl", label: "Tanggal", tipe: "tanggal" }, { kunci: "produk", label: "Produk", tipe: "teks" },
      { kunci: "qty", label: "Jumlah (pack/karton)", tipe: "angka" }, { kunci: "berat_kg", label: "Berat (kg)", tipe: "angka" }, { kunci: "nilai_jual", label: "Nilai jual", tipe: "rupiah" }, { kunci: "hpp", label: "Perkiraan biaya", tipe: "rupiah" }, { kunci: "alasan", label: "Alasan", tipe: "teks" }],
      baris, total: { minggu: "Total", nilai_jual: jumlahkan(baris, "nilai_jual"), hpp: jumlahkan(baris, "hpp") },
      catatan: "Barang yang dijual dari stok yang belum pernah dicatat. Perkiraan biaya memakai HPP rata-rata saat ini (0 bila produk belum pernah dibeli), sehingga laba atas barang ini hanya perkiraan." };
  }

  if (kode === "kendaraan" || kode === "gaji-prive") {
    type Biaya = { jumlah: number; penerima: string | null; vehicles: { nama: string } | Array<{ nama: string }> | null; expense_categories: { nama: string; jenis: string } | Array<{ nama: string; jenis: string }> | null };
    const data = await ambilSemua<Biaya>((a, b) => sb.from("expenses").select("jumlah, penerima, vehicles(nama), expense_categories(nama, jenis)").eq("status", "aktif").gte("tgl", dari).lte("tgl", sampai).order("tgl").range(a, b));
    const satu = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? x[0] ?? null : x);
    const kumpul = new Map<string, { a: string; b: string; n: number; total: number }>();
    for (const d of data) {
      const kat = satu(d.expense_categories); const kend = satu(d.vehicles);
      if (kode === "kendaraan" && !kend) continue;
      if (kode === "gaji-prive" && !(kat?.jenis === "prive" || kat?.nama === "Gaji")) continue;
      const a = kode === "kendaraan" ? kend!.nama : (d.penerima ?? "(tanpa nama)"); const b = kat?.nama ?? "-";
      const kunci = `${a}\u0000${b}`; const x = kumpul.get(kunci) ?? { a, b, n: 0, total: 0 };
      x.n += 1; x.total += Number(d.jumlah); kumpul.set(kunci, x);
    }
    const baris = [...kumpul.values()].sort((x, y) => x.a.localeCompare(y.a) || y.total - x.total).map((x) => ({ untuk: x.a, kategori: x.b, jumlah_catatan: x.n, total: x.total }));
    const label = kode === "kendaraan" ? "Kendaraan" : "Penerima";
    return { judul: kode === "kendaraan" ? "Biaya kendaraan" : "Gaji dan prive", kolom: [{ kunci: "untuk", label, tipe: "teks" }, { kunci: "kategori", label: "Kategori", tipe: "teks" }, { kunci: "jumlah_catatan", label: "Jumlah catatan", tipe: "angka" }, { kunci: "total", label: "Total", tipe: "rupiah" }],
      baris, total: { untuk: "Total", total: jumlahkan(baris, "total") },
      catatan: kode === "kendaraan" ? "Hanya biaya yang ditandai kendaraan saat dicatat (BBM, servis, pajak, parkir dan tol)." : "Hanya kategori Gaji dan kategori prive. Isi kolom \"Untuk siapa\" saat mencatat agar terbaca per orang. Prive tidak dihitung sebagai biaya usaha." };
  }

  if (kode === "jasa") {
    type Jasa = { jenis: string; tgl: string; customer_id: string; pendapatan: number; biaya_langsung: number };
    const data = await ambilSemua<Jasa>((a, b) => sb.from("v_service_profit").select("jenis, tgl, customer_id, pendapatan, biaya_langsung").gte("tgl", dari).lte("tgl", sampai).order("tgl", { ascending: false }).range(a, b));
    const ids = [...new Set(data.map((d) => d.customer_id))];
    const { data: pel } = ids.length ? await sb.from("customers").select("id, nama").in("id", ids) : { data: [] as Array<{ id: string; nama: string }> };
    const nama = new Map((pel ?? []).map((p: { id: string; nama: string }) => [p.id, p.nama]));
    const baris = data.map((d) => ({ tgl: d.tgl, jenis: d.jenis === "sewa" ? "Sewa storage" : "Ekspedisi", pelanggan: nama.get(d.customer_id) ?? "-", pendapatan: Number(d.pendapatan), biaya: Number(d.biaya_langsung), laba: Number(d.pendapatan) - Number(d.biaya_langsung) }));
    return { judul: "Sewa dan ekspedisi", kolom: [{ kunci: "tgl", label: "Tanggal", tipe: "tanggal" }, { kunci: "jenis", label: "Jenis", tipe: "teks" }, { kunci: "pelanggan", label: "Pelanggan", tipe: "teks" }, { kunci: "pendapatan", label: "Pendapatan", tipe: "rupiah" }, { kunci: "biaya", label: "Biaya langsung", tipe: "rupiah" }, { kunci: "laba", label: "Laba", tipe: "rupiah" }],
      baris, total: { tgl: "Total", pendapatan: jumlahkan(baris, "pendapatan"), biaya: jumlahkan(baris, "biaya"), laba: jumlahkan(baris, "laba") },
      catatan: "Faktur sewa dan ekspedisi yang terbit (tanpa PPN). Biaya langsung hanya ada untuk ekspedisi: uang jalan, BBM, fee, dan biaya lain per trip." };
  }

  if (kode === "harga-diubah") {
    const data = await ambilSemua<{ harga_satuan: number; harga_standar: number | null; alasan_harga: string; pricing_unit: string; qty_dasar: number; products: { nama: string } | Array<{ nama: string }> | null; sales_orders: { nomor: string | null; tgl: string; status: string; customers: { nama: string } | Array<{ nama: string }> | null } | Array<{ nomor: string | null; tgl: string; status: string; customers: { nama: string } | Array<{ nama: string }> | null }> | null }>((a, b) =>
      sb.from("sales_order_items").select("harga_satuan, harga_standar, alasan_harga, pricing_unit, qty_dasar, products(nama), sales_orders!inner(nomor, tgl, status, customers(nama))")
        .not("alasan_harga", "is", null).gte("sales_orders.tgl", dari).lte("sales_orders.tgl", sampai).neq("sales_orders.status", "batal").range(a, b));
    const satu = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? x[0] ?? null : x);
    const baris = data.map((d) => {
      const o = satu(d.sales_orders); const pr = satu(d.products); const cu = satu(o?.customers ?? null);
      const std = d.harga_standar == null ? null : Number(d.harga_standar);
      return { tgl: o?.tgl ?? null, nomor: o?.nomor ?? "-", pelanggan: cu?.nama ?? "-", produk: pr?.nama ?? "-", satuan: d.pricing_unit, standar: std, jual: Number(d.harga_satuan),
        selisih_persen: std ? ((Number(d.harga_satuan) - std) * 100) / std : null, alasan: d.alasan_harga };
    }).sort((x, y) => String(y.tgl).localeCompare(String(x.tgl)));
    return { judul: "Harga diubah", kolom: [{ kunci: "tgl", label: "Tanggal order", tipe: "tanggal" }, { kunci: "nomor", label: "Order", tipe: "teks" }, { kunci: "pelanggan", label: "Pelanggan", tipe: "teks" }, { kunci: "produk", label: "Produk", tipe: "teks" },
      { kunci: "satuan", label: "Satuan", tipe: "teks" }, { kunci: "standar", label: "Harga standar", tipe: "rupiah" }, { kunci: "jual", label: "Harga jual", tipe: "rupiah" }, { kunci: "selisih_persen", label: "Selisih", tipe: "persen" }, { kunci: "alasan", label: "Alasan", tipe: "teks" }],
      baris, catatan: "Baris order yang harga jualnya berbeda dari harga standar (daftar harga atau harga khusus pelanggan). Selisih negatif = diskon." };
  }

  // kedaluwarsa
  const { data } = await sb.from("v_expiring_batches").select("produk, nomor_batch, lokasi, tgl_kedaluwarsa, sisa_hari, level_umur, saldo_dasar, saldo_berat_gram, tracking").order("tgl_kedaluwarsa");
  const baris = (data ?? []).map((d) => ({ produk: d.produk as string, batch: d.nomor_batch as string, lokasi: d.lokasi as string, kedaluwarsa: d.tgl_kedaluwarsa as string, sisa_hari: Number(d.sisa_hari), level: d.level_umur as string, qty: Number(d.saldo_dasar), berat_kg: d.tracking === "catch_weight" ? Number(d.saldo_berat_gram) / 1000 : null }));
  return { judul: "Batch hampir kedaluwarsa", kolom: [{ kunci: "produk", label: "Produk", tipe: "teks" }, { kunci: "batch", label: "Batch", tipe: "teks" }, { kunci: "lokasi", label: "Lokasi", tipe: "teks" }, { kunci: "kedaluwarsa", label: "Kedaluwarsa", tipe: "tanggal" }, { kunci: "sisa_hari", label: "Sisa hari", tipe: "angka" }, { kunci: "level", label: "Status", tipe: "teks" }, { kunci: "qty", label: "Jumlah", tipe: "angka" }, { kunci: "berat_kg", label: "Berat (kg)", tipe: "angka" }], baris };
}

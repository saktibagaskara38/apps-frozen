import { tambahHari } from "@/lib/beranda/ringkasan";

export type StokProduk = { product_id: string; produk: string; sku: string; min_stock: number; saldo: number };
export type RiwayatBeli = { supplier_id: string | null; qty: number; harga: number | null };
export type SaranBaris = { product_id: string; produk: string; sku: string; saldo: number; min: number; qty: number; harga: number | null; brand_id?: string; merek?: string };
export type SaranPemasok = { supplier_id: string | null; nama: string | null; baris: SaranBaris[] };

/**
 * Susun saran restok: produk di bawah minimum, dikelompokkan per pemasok langganan (dari PO terakhir).
 * Jumlah = pembelian terakhir, tetapi tidak kurang dari kebutuhan untuk mencapai 2x minimum.
 * Produk yang masih punya PO terbuka tidak disarankan lagi.
 */
export function susunSaran(opsi: {
  stok: StokProduk[]; riwayat: Map<string, RiwayatBeli>; terbuka: Set<string>; namaPemasok: Map<string, string>;
}): SaranPemasok[] {
  const kelompok = new Map<string, SaranPemasok>();
  for (const s of opsi.stok) {
    if (s.min_stock <= 0 || s.saldo >= s.min_stock || opsi.terbuka.has(s.product_id)) continue;
    const r = opsi.riwayat.get(s.product_id);
    const kebutuhan = Math.max(1, s.min_stock * 2 - s.saldo);
    const qty = Math.max(r?.qty ?? 0, kebutuhan);
    const kunci = r?.supplier_id ?? "";
    const g = kelompok.get(kunci) ?? { supplier_id: r?.supplier_id ?? null, nama: r?.supplier_id ? (opsi.namaPemasok.get(r.supplier_id) ?? null) : null, baris: [] };
    g.baris.push({ product_id: s.product_id, produk: s.produk, sku: s.sku, saldo: s.saldo, min: s.min_stock, qty, harga: r?.harga ?? null });
    kelompok.set(kunci, g);
  }
  return [...kelompok.values()]
    .map((g) => ({ ...g, baris: g.baris.sort((a, b) => a.produk.localeCompare(b.produk)) }))
    .sort((a, b) => (a.supplier_id === null ? 1 : 0) - (b.supplier_id === null ? 1 : 0) || (a.nama ?? "").localeCompare(b.nama ?? ""));
}

/** Tanggal kedaluwarsa dugaan: tanggal terima + umur simpan produk (hari). Null bila umur simpan belum diisi. */
export function kedaluwarsaOtomatis(tglTerima: string, umurHari: number | null | undefined): string {
  return umurHari && umurHari > 0 ? tambahHari(tglTerima, umurHari) : "";
}

/** Nomor batch dugaan: SKU-YYMMDD (tanggal terima). Bisa diganti bila pemasok mencantumkan nomor batch sendiri. */
export function nomorBatchOtomatis(sku: string, tglTerima: string): string {
  return `${sku}-${tglTerima.slice(2, 4)}${tglTerima.slice(5, 7)}${tglTerima.slice(8, 10)}`.slice(0, 60);
}

export type BarisPesan = { nama: string; sku: string; qty: number; satuan: string; harga?: number | null };

/** Teks pesanan untuk WhatsApp/pesan singkat. Harga hanya dimuat bila diberikan. */
export function teksPesananPO(p: {
  usaha: string; nomor: string; pemasok: string; tgl: string; tiba?: string | null; catatan?: string | null; baris: BarisPesan[];
  formatTanggal: (t: string) => string; formatRupiah: (n: number) => string;
}): string {
  const daftar = p.baris.map((b, i) => `${i + 1}. ${b.nama} (${b.sku}): ${b.qty} ${b.satuan}${b.harga != null ? ` @ ${p.formatRupiah(b.harga)}` : ""}`).join("\n");
  return [
    `Halo ${p.pemasok}, berikut pesanan pembelian dari ${p.usaha}.`,
    `No. PO: ${p.nomor} (${p.formatTanggal(p.tgl)})`,
    "",
    daftar,
    "",
    p.tiba ? `Mohon dikirim paling lambat ${p.formatTanggal(p.tiba)}.` : "Mohon konfirmasi jadwal pengiriman.",
    p.catatan ? `Catatan: ${p.catatan}` : "",
    "Terima kasih.",
  ].filter((x, i, a) => x !== "" || (a[i - 1] !== "" && i < a.length - 1)).join("\n");
}

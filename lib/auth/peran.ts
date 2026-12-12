export const PERAN = ["owner", "admin", "keuangan", "gudang", "sales"] as const;
export type Peran = (typeof PERAN)[number];

export const NAMA_PERAN: Record<Peran, string> = {
  owner: "Owner",
  admin: "Admin",
  keuangan: "Keuangan",
  gudang: "Gudang",
  sales: "Sales",
};

export type IkonNav =
  | "beranda" | "penjualan" | "stok" | "piutang" | "pembelian" | "produk"
  | "pelanggan" | "pemasok" | "gudang" | "harga" | "biaya" | "jasa" | "laporan" | "pengaturan" | "pengguna";

export type ItemNav = {
  href: string;
  label: string;
  ikon: IkonNav;
  peran: readonly Peran[];
  /** Fase yang membangun modul ini (untuk halaman "segera") */
  fase?: number;
};

const SEMUA = PERAN;

export const NAV: readonly ItemNav[] = [
  { href: "/", label: "Beranda", ikon: "beranda", peran: SEMUA },
  { href: "/penjualan", label: "Penjualan", ikon: "penjualan", peran: SEMUA },
  { href: "/stok", label: "Stok", ikon: "stok", peran: SEMUA },
  { href: "/piutang", label: "Piutang", ikon: "piutang", peran: ["owner", "admin", "keuangan", "sales"] },
  { href: "/pembelian", label: "Pembelian", ikon: "pembelian", peran: ["owner", "admin", "keuangan", "gudang"] },
  { href: "/produk", label: "Produk", ikon: "produk", peran: SEMUA },
  { href: "/pelanggan", label: "Pelanggan", ikon: "pelanggan", peran: SEMUA },
  { href: "/pemasok", label: "Pemasok", ikon: "pemasok", peran: ["owner", "admin", "keuangan", "gudang"] },
  { href: "/daftar-harga", label: "Daftar harga", ikon: "harga", peran: ["owner", "admin", "keuangan"] },
  { href: "/gudang", label: "Gudang", ikon: "gudang", peran: ["owner", "admin"] },
  { href: "/jasa", label: "Sewa dan ekspedisi", ikon: "jasa", peran: ["owner", "admin", "keuangan"] },
  { href: "/biaya", label: "Biaya", ikon: "biaya", peran: ["owner", "admin", "keuangan"] },
  { href: "/laporan", label: "Laporan", ikon: "laporan", peran: ["owner", "admin", "keuangan"] },
  { href: "/pengaturan", label: "Pengaturan", ikon: "pengaturan", peran: ["owner"] },
  { href: "/pengaturan/pengguna", label: "Pengguna", ikon: "pengguna", peran: ["owner"] },
];

export function navUntuk(peran: Peran): ItemNav[] {
  return NAV.filter((i) => i.peran.includes(peran));
}

/** Tiga tujuan utama di navigasi bawah (HP), diapit tombol + di tengah dan Menu; sisanya masuk "Menu". */
export function navUtama(peran: Peran): ItemNav[] {
  const urut = ["/", "/penjualan", "/stok"];
  const semua = navUntuk(peran);
  return urut.map((h) => semua.find((i) => i.href === h)).filter((i): i is ItemNav => Boolean(i));
}

export type AksiCepat = { href: string; label: string; ikon: "order" | "terima" | "bayar" | "biaya" };

/** Pintasan pada tombol + di navigasi bawah, menurut peran. */
export function aksiCepat(peran: Peran): AksiCepat[] {
  const semua: Array<AksiCepat & { peran: readonly Peran[] }> = [
    { href: "/penjualan/order/baru", label: "Order baru", ikon: "order", peran: ["owner", "admin", "sales"] },
    { href: "/pembelian/penerimaan/baru", label: "Terima barang", ikon: "terima", peran: ["owner", "admin", "keuangan", "gudang"] },
    { href: "/piutang", label: "Catat bayar", ikon: "bayar", peran: ["owner", "admin", "keuangan", "sales"] },
    { href: "/biaya", label: "Catat biaya", ikon: "biaya", peran: ["owner", "admin", "keuangan"] },
  ];
  return semua.filter((a) => a.peran.includes(peran)).map(({ href, label, ikon }) => ({ href, label, ikon }));
}

export function navLainnya(peran: Peran): ItemNav[] {
  const utama = new Set(navUtama(peran).map((i) => i.href));
  return navUntuk(peran).filter((i) => !utama.has(i.href));
}

export function bolehMengakses(peran: Peran, path: string): boolean {
  const item = [...NAV].sort((a, b) => b.href.length - a.href.length).find((i) => i.href !== "/" && (path === i.href || path.startsWith(i.href + "/")));
  return item ? item.peran.includes(peran) : true;
}

export function adalahPeran(v: unknown): v is Peran {
  return typeof v === "string" && (PERAN as readonly string[]).includes(v);
}

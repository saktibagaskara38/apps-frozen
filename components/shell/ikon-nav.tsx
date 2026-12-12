import { Boxes, Building2, ChartColumn, House, Package, Receipt, Settings, ShoppingCart, Snowflake, Tags, Truck, UserCog, Users, Wallet, Warehouse } from "lucide-react";
import type { IkonNav } from "@/lib/auth/peran";

const PETA: Record<IkonNav, typeof House> = {
  beranda: House, penjualan: ShoppingCart, stok: Snowflake, piutang: Receipt, pembelian: Truck,
  produk: Package, pelanggan: Users, pemasok: Building2, gudang: Warehouse, harga: Tags, biaya: Wallet, jasa: Truck, laporan: ChartColumn, pengaturan: Settings, pengguna: UserCog,
};

export function IkonNavigasi({ nama, size = 20 }: { nama: IkonNav; size?: number }) {
  const Ikon = PETA[nama] ?? Boxes;
  return <Ikon size={size} strokeWidth={1.75} aria-hidden />;
}

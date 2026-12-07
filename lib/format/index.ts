import { format } from "date-fns";
import { id } from "date-fns/locale";

const nf = new Intl.NumberFormat("id-ID");

/** Rupiah bulat: 1250000 -> "Rp1.250.000" */
export function formatRupiah(n: number | bigint): string {
  const neg = n < 0;
  const abs = typeof n === "bigint" ? (n < 0n ? -n : n) : Math.abs(Math.round(n));
  return `${neg ? "-" : ""}Rp${nf.format(abs)}`;
}

/** Gram bulat -> "12,4 kg" (satu desimal, dibulatkan) */
export function formatBerat(gram: number): string {
  return `${new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(gram / 1000)} kg`;
}

/** "7 Des 2026" */
export function formatTanggal(d: Date | string): string {
  return format(typeof d === "string" ? new Date(d) : d, "d MMM yyyy", { locale: id });
}

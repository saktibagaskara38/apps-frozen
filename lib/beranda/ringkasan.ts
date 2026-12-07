import { formatRupiah } from "@/lib/format";

/** Tambah (atau kurangi) hari pada tanggal YYYY-MM-DD tanpa terpengaruh zona waktu server. */
export function tambahHari(tgl: string, n: number): string {
  const [y = 1970, m = 1, d = 1] = tgl.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export type TitikHarian = { tgl: string; nilai: number };

/** Total per hari untuk `jumlah` hari yang berakhir di `akhir` (hari tanpa data bernilai 0). */
export function deretHarian(baris: ReadonlyArray<{ tgl: string | null; omzet: number | string | null }>, akhir: string, jumlah: number): TitikHarian[] {
  const total = new Map<string, number>();
  for (const b of baris) if (b.tgl) total.set(b.tgl, (total.get(b.tgl) ?? 0) + Number(b.omzet ?? 0));
  return Array.from({ length: jumlah }, (_, i) => {
    const tgl = tambahHari(akhir, i - jumlah + 1);
    return { tgl, nilai: total.get(tgl) ?? 0 };
  });
}

/** Perubahan persen terhadap pembanding; null bila pembanding nol (tidak bermakna). */
export function perubahanPersen(sekarang: number, sebelumnya: number): number | null {
  if (!sebelumnya) return null;
  return Math.round(((sekarang - sebelumnya) / Math.abs(sebelumnya)) * 100);
}

/** Rupiah ringkas untuk kartu dan grafik: Rp12,5 jt, Rp1,2 M. */
export function rupiahRingkas(n: number): string {
  const a = Math.abs(n);
  const f = (x: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(x);
  if (a >= 1e9) return `${n < 0 ? "-" : ""}Rp${f(a / 1e9)} M`;
  if (a >= 1e6) return `${n < 0 ? "-" : ""}Rp${f(a / 1e6)} jt`;
  return formatRupiah(n);
}

export type BarisAging = { belum_jatuh_tempo: number | null; hari_0_7: number | null; hari_8_14: number | null; hari_15_30: number | null; hari_di_atas_30: number | null };

/** Piutang dikelompokkan menjadi empat kelompok umur untuk grafik donat. */
export function kelompokAging(baris: ReadonlyArray<BarisAging>) {
  const j = (k: keyof BarisAging) => baris.reduce((a, r) => a + Number(r[k] ?? 0), 0);
  return [
    { label: "Belum jatuh tempo", nilai: j("belum_jatuh_tempo") },
    { label: "Lewat 0–14 hari", nilai: j("hari_0_7") + j("hari_8_14") },
    { label: "Lewat 15–30 hari", nilai: j("hari_15_30") },
    { label: "Lewat > 30 hari", nilai: j("hari_di_atas_30") },
  ];
}

import { formatRupiah, formatTanggal } from "@/lib/format";

export type FakturTagihan = { invoice_id: string; nomor: string; tgl: string; jatuh_tempo: string; total: number; sudah_dibayar: number; sisa: number; hari_terlambat: number; proyek?: string | null };
export type KonteksPengingat = {
  pelanggan: { id: string; nama: string; wa_nomor: string | null; boleh_diingatkan: boolean };
  usaha: { nama_usaha: string; info_pembayaran: string };
  faktur: FakturTagihan[];
  total_sisa: number;
  terakhir_diingatkan: string | null;
};

export const VARIABEL_TEMPLAT = [
  "nama_pelanggan", "nama_usaha", "nomor_faktur", "tgl_faktur", "total", "jatuh_tempo", "sisa", "hari_terlambat",
  "sudah_dibayar", "info_pembayaran", "daftar_faktur", "total_sisa", "rincian_proyek",
] as const;

export const MAKS_FAKTUR_DALAM_PESAN = 5;
export const MAKS_PANJANG_TAUTAN = 2000;

/** Daftar lima faktur tertua (jatuh tempo paling lama) dan ringkasan sisanya. */
export function daftarFaktur(faktur: FakturTagihan[], maks = MAKS_FAKTUR_DALAM_PESAN): string {
  const urut = [...faktur].sort((a, b) => a.jatuh_tempo.localeCompare(b.jatuh_tempo) || a.nomor.localeCompare(b.nomor));
  const baris = urut.slice(0, maks).map((f) => `- ${f.nomor}, jatuh tempo ${formatTanggal(f.jatuh_tempo)}, sisa ${formatRupiah(f.sisa)}${f.proyek ? ` (proyek ${f.proyek})` : ""}`);
  const sisa = urut.slice(maks);
  if (sisa.length) baris.push(`- dan ${sisa.length} faktur lain senilai ${formatRupiah(sisa.reduce((a, f) => a + f.sisa, 0))}`);
  return baris.join("\n");
}

/** Sisa tagihan per proyek. Kosong bila tidak ada faktur yang memakai proyek. */
export function rincianProyek(faktur: FakturTagihan[]): Array<{ proyek: string; sisa: number; jumlah: number }> {
  if (!faktur.some((f) => f.proyek)) return [];
  const peta = new Map<string, { sisa: number; jumlah: number }>();
  for (const f of faktur) {
    const k = f.proyek ?? "Tanpa proyek";
    const x = peta.get(k) ?? { sisa: 0, jumlah: 0 };
    peta.set(k, { sisa: x.sisa + f.sisa, jumlah: x.jumlah + 1 });
  }
  return [...peta].map(([proyek, v]) => ({ proyek, ...v })).sort((a, b) => a.proyek.localeCompare(b.proyek));
}

/** Nilai variabel templat. Faktur acuan = yang paling lama jatuh tempo. */
export function variabelPengingat(k: KonteksPengingat): Record<string, string> {
  const urut = [...k.faktur].sort((a, b) => a.jatuh_tempo.localeCompare(b.jatuh_tempo) || a.nomor.localeCompare(b.nomor));
  const f = urut[0];
  const info = k.usaha.info_pembayaran.trim();
  return {
    nama_pelanggan: k.pelanggan.nama, nama_usaha: k.usaha.nama_usaha, info_pembayaran: info,
    nomor_faktur: f?.nomor ?? "-", tgl_faktur: f ? formatTanggal(f.tgl) : "-", total: f ? formatRupiah(f.total) : "-",
    jatuh_tempo: f ? formatTanggal(f.jatuh_tempo) : "-", sisa: f ? formatRupiah(f.sisa) : "-",
    hari_terlambat: f ? String(Math.max(0, f.hari_terlambat)) : "0", sudah_dibayar: f ? formatRupiah(f.sudah_dibayar) : formatRupiah(0),
    daftar_faktur: daftarFaktur(k.faktur), total_sisa: formatRupiah(k.total_sisa),
    rincian_proyek: rincianProyek(k.faktur).map((r) => `- ${r.proyek}: ${formatRupiah(r.sisa)}`).join("\n"),
  };
}

/** Ganti {variabel}; variabel yang tidak dikenal dibiarkan apa adanya agar kelihatan di pratinjau. Spasi ganda akibat variabel kosong dirapikan. */
export function isiTemplat(isi: string, v: Record<string, string>): string {
  return isi.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in v ? v[k]! : m)).replace(/[ \t]{2,}/g, " ").replace(/ +\n/g, "\n").trim();
}

/** Variabel dalam templat yang tidak dikenal (salah ketik). */
export function variabelTakDikenal(isi: string): string[] {
  const ada = new Set<string>(VARIABEL_TEMPLAT);
  return [...new Set([...isi.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]!).filter((k) => !ada.has(k)))];
}

/** Kode templat yang diusulkan dari kondisi faktur. */
export function usulTemplat(faktur: FakturTagihan[]): string {
  if (faktur.length === 0) return "jatuh_tempo";
  const f = [...faktur].sort((a, b) => a.jatuh_tempo.localeCompare(b.jatuh_tempo))[0]!;
  if (faktur.length > 1 && faktur.some((x) => x.hari_terlambat > 0)) return "terlambat_lama";
  if (f.sudah_dibayar > 0) return "kurang_bayar";
  if (f.hari_terlambat > 30) return "terlambat_lama";
  if (f.hari_terlambat > 0) return "lewat_jatuh_tempo";
  return "jatuh_tempo";
}

/** Tautan wa.me. Bila lebih dari 2000 karakter, teks dipangkas dan diberi tanda. */
export function tautanWa(nomor: string, teks: string): { url: string; dipangkas: boolean } {
  const buat = (t: string) => `https://wa.me/${nomor}?text=${encodeURIComponent(t)}`;
  let url = buat(teks);
  if (url.length < MAKS_PANJANG_TAUTAN) return { url, dipangkas: false };
  let t = teks;
  while (url.length >= MAKS_PANJANG_TAUTAN && t.length > 0) {
    t = t.slice(0, Math.max(0, t.length - Math.max(20, Math.ceil((url.length - MAKS_PANJANG_TAUTAN) / 3) + 5)));
    url = buat(`${t.trimEnd()}…`);
  }
  return { url, dipangkas: true };
}

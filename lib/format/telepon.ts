export const PESAN_WA_TIDAK_VALID =
  "Nomor WhatsApp tidak valid. Tulis dengan awalan 08 atau 62, 9 sampai 14 digit, contoh 081234567890.";

/** Ubah nomor ke format internasional tanpa plus dan tanpa nol di depan (0812... menjadi 62812...). Null bila tidak valid. */
export function normalisasiWa(mentah: string): string | null {
  const bersih = mentah.replace(/[\s\-().]/g, "");
  if (!/^\+?[0-9]+$/.test(bersih)) return null;
  let d = bersih.replace(/^\+/, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62[0-9]{8,13}$/.test(d) ? d : null;
}

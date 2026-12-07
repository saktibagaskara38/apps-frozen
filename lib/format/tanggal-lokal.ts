/** Tanggal hari ini (YYYY-MM-DD) di zona waktu usaha, bukan zona waktu server. */
export function hariIniDi(zona = "Asia/Jakarta", sekarang = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).format(sekarang);
}

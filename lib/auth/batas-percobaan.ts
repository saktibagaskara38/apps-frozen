// Pembatas percobaan masuk (tambahan di atas pembatas bawaan Supabase Auth).
// Disimpan di memori instance: cukup untuk memperlambat tebakan; bukan jaminan lintas instance.
const JENDELA_MS = 15 * 60 * 1000;
const MAKS = 5;
const gagal = new Map<string, number[]>();

export function sisaPercobaan(kunci: string, sekarang = Date.now()): number {
  const daftar = (gagal.get(kunci) ?? []).filter((t) => sekarang - t < JENDELA_MS);
  gagal.set(kunci, daftar);
  return Math.max(0, MAKS - daftar.length);
}

export function catatGagal(kunci: string, sekarang = Date.now()) {
  const daftar = (gagal.get(kunci) ?? []).filter((t) => sekarang - t < JENDELA_MS);
  daftar.push(sekarang);
  gagal.set(kunci, daftar);
}

export function resetPercobaan(kunci: string) {
  gagal.delete(kunci);
}

export function menitTunggu(kunci: string, sekarang = Date.now()): number {
  const daftar = gagal.get(kunci) ?? [];
  const tertua = Math.min(...daftar, sekarang);
  return Math.max(1, Math.ceil((JENDELA_MS - (sekarang - tertua)) / 60000));
}

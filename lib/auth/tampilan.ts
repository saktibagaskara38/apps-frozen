import { PERAN, adalahPeran, type Peran } from "./peran";

/** Nama cookie dan header untuk mode "lihat sebagai". Header dihormati database hanya bila pemanggilnya owner. */
export const COOKIE_TAMPILAN = "peran-tampilan";
export const HEADER_TAMPILAN = "x-peran-tampilan";

/** Peran yang boleh dipilih owner untuk dilihat (semua kecuali owner sendiri). */
export const PERAN_TAMPILAN = PERAN.filter((p) => p !== "owner");

/** Nilai cookie yang sah, atau undefined. Owner tidak disimpan: kembali ke owner = hapus cookie. */
export function bacaTampilan(nilai: string | undefined | null): Peran | undefined {
  return adalahPeran(nilai) && nilai !== "owner" ? nilai : undefined;
}

/** Peran yang dipakai aplikasi: hanya owner asli yang boleh berganti tampilan. */
export function peranEfektif(asli: Peran, cookie: string | undefined | null): Peran {
  return asli === "owner" ? (bacaTampilan(cookie) ?? asli) : asli;
}

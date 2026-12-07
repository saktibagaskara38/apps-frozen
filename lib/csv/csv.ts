/** Pembaca CSV sederhana (RFC 4180): kutip ganda, koma atau titik koma sebagai pemisah, baris baru CRLF atau LF. */
export function bacaCsv(teks: string): string[][] {
  const isi = teks.replace(/^﻿/, "");
  const pemisah = (isi.split(/\r?\n/)[0] ?? "").split(";").length > (isi.split(/\r?\n/)[0] ?? "").split(",").length ? ";" : ",";
  const baris: string[][] = [];
  let sel = "", rec: string[] = [], kutip = false;
  for (let i = 0; i < isi.length; i++) {
    const c = isi[i]!;
    if (kutip) {
      if (c === '"') { if (isi[i + 1] === '"') { sel += '"'; i++; } else kutip = false; }
      else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === pemisah) { rec.push(sel); sel = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && isi[i + 1] === "\n") i++;
      rec.push(sel); sel = "";
      if (rec.some((x) => x.trim() !== "")) baris.push(rec);
      rec = [];
    } else sel += c;
  }
  rec.push(sel);
  if (rec.some((x) => x.trim() !== "")) baris.push(rec);
  return baris;
}

/** Baris pertama jadi nama kolom (huruf kecil). Mengembalikan objek per baris beserta nomor baris di berkas (mulai 2). */
export function csvKeObjek(teks: string): { kolom: string[]; baris: Array<{ no: number; nilai: Record<string, string> }> } {
  const semua = bacaCsv(teks);
  const kolom = (semua[0] ?? []).map((k) => k.trim().toLowerCase());
  const baris = semua.slice(1).map((r, i) => ({
    no: i + 2,
    nilai: Object.fromEntries(kolom.map((k, j) => [k, (r[j] ?? "").trim()])),
  }));
  return { kolom, baris };
}

function lolos(s: string) {
  // cegah rumus spreadsheet pada templat dan ekspor
  const aman = /^[=+\-@]/.test(s) ? "'" + s : s;
  return /[",\n\r;]/.test(aman) ? `"${aman.replace(/"/g, '""')}"` : aman;
}
export function buatCsv(kolom: string[], baris: string[][]): string {
  return [kolom, ...baris].map((r) => r.map(lolos).join(",")).join("\r\n") + "\r\n";
}

"use client";

import { useState, useTransition } from "react";
import { Download } from "lucide-react";
import { Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import { buatCsv, csvKeObjek } from "@/lib/csv/csv";
import type { BarisCsv, HasilBaris } from "@/lib/validasi/impor";

type Hasil = { error?: string; hasil?: HasilBaris[]; tersimpan?: number };

export function ImporCsv({ judulTemplat, templat, kolomWajib, aksi, kembali }: {
  judulTemplat: string;
  templat: { kolom: string[]; contoh: string[][] };
  kolomWajib: string[];
  aksi: (baris: BarisCsv[], simpan: boolean) => Promise<Hasil>;
  kembali: string;
}) {
  const [baris, setBaris] = useState<BarisCsv[] | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pending, mulai] = useTransition();

  const unduh = () => {
    const url = URL.createObjectURL(new Blob(["﻿" + buatCsv(templat.kolom, templat.contoh)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = judulTemplat; a.click();
    URL.revokeObjectURL(url);
  };

  const pilihBerkas = async (f: File | undefined) => {
    setHasil(null); setBaris(null); setGalat(null);
    if (!f) return;
    if (f.size > 1024 * 1024) { setGalat("Ukuran berkas maksimal 1 MB."); return; }
    const { kolom, baris: b } = csvKeObjek(await f.text());
    const hilang = kolomWajib.filter((k) => !kolom.includes(k));
    if (hilang.length) { setGalat(`Kolom wajib tidak ditemukan: ${hilang.join(", ")}. Unduh templat untuk melihat format yang benar.`); return; }
    if (!b.length) { setGalat("Berkas tidak berisi baris data."); return; }
    setBaris(b);
    mulai(async () => setHasil(await aksi(b, false)));
  };

  const adaSiap = hasil?.hasil?.some((h) => h.ok) ?? false;
  const selesai = hasil?.tersimpan !== undefined;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Tombol type="button" varian="sekunder" onClick={unduh}><Download size={16} aria-hidden /> Unduh templat CSV</Tombol>
        <label className="space-y-1.5 text-sm font-medium">
          <span className="block">Berkas CSV</span>
          <input type="file" accept=".csv,text/csv" onChange={(e) => void pilihBerkas(e.target.files?.[0])}
            className="block min-h-11 rounded-md border border-line bg-surface px-3 py-2 text-base" />
        </label>
      </div>
      {galat && <Pesan nada="crit">{galat}</Pesan>}
      {hasil?.error && <Pesan nada="crit">{hasil.error}</Pesan>}
      {pending && !hasil && <p role="status" className="text-sm text-muted">Memeriksa berkas…</p>}
      {hasil?.hasil && baris && (
        <>
          <p role="status" className="text-sm">
            {selesai
              ? `${hasil.tersimpan} baris tersimpan, ${hasil.hasil.filter((h) => !h.ok).length} gagal.`
              : `${hasil.hasil.filter((h) => h.ok).length} baris siap, ${hasil.hasil.filter((h) => !h.ok).length} bermasalah. Baris bermasalah dilewati.`}
          </p>
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="w-full text-sm">
              <caption className="sr-only">Hasil pemeriksaan berkas</caption>
              <thead className="border-b border-line text-left text-muted">
                <tr><th scope="col" className="px-3 py-2">Baris</th><th scope="col" className="px-3 py-2">Isi</th><th scope="col" className="px-3 py-2">Hasil</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {hasil.hasil.map((h) => {
                  const b = baris.find((x) => x.no === h.no);
                  return (
                    <tr key={h.no}>
                      <td className="px-3 py-2 tabular-nums">{h.no}</td>
                      <td className="max-w-64 break-words px-3 py-2">{Object.values(b?.nilai ?? {}).slice(0, 2).join(" · ")}</td>
                      <td className="px-3 py-2">{h.ok ? <Lencana nada="ok">{h.pesan}</Lencana> : <Lencana nada="crit">{h.pesan}</Lencana>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!selesai && (
            <Tombol type="button" disabled={!adaSiap || pending} menyimpan
              onClick={() => mulai(async () => setHasil(await aksi(baris, true)))}>
              {pending ? "Menyimpan…" : "Impor baris yang siap"}
            </Tombol>
          )}
          {selesai && <a href={kembali} className="inline-block min-h-11 content-center font-medium text-accent underline underline-offset-2">Kembali ke daftar</a>}
        </>
      )}
    </div>
  );
}

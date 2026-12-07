"use client";

import { useState } from "react";
import { Download, MessageCircle, Share2 } from "lucide-react";
import { Kartu } from "@/components/ui/kartu";
import { tautanWa } from "@/lib/pengingat/templat";

/** Kirim PO ke pemasok: bagikan PDF (menu bagikan HP), unduh PDF, atau buka WhatsApp dengan teks pesanan. */
export function KirimPO({ nomor, pdfUrl, teksAwal, waNomor }: { nomor: string; pdfUrl: string; teksAwal: string; waNomor: string | null }) {
  const [teks, setTeks] = useState(teksAwal);
  const [info, setInfo] = useState("");
  const nama = `${nomor.replace(/[^A-Za-z0-9._-]/g, "-")}.pdf`;

  async function bagikan() {
    setInfo("");
    try {
      const res = await fetch(pdfUrl, { credentials: "same-origin" });
      if (!res.ok) throw new Error("gagal unduh");
      const file = new File([await res.blob()], nama, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: teks, title: `PO ${nomor}` }); return; }
      setInfo("Perangkat ini belum mendukung membagikan berkas. Gunakan Unduh PDF lalu lampirkan di WhatsApp.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setInfo("Gagal membagikan dokumen. Coba Unduh PDF.");
    }
  }
  const wa = waNomor ? tautanWa(waNomor, teks) : null;
  const kelas = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium hover:bg-hover";
  return (
    <Kartu className="space-y-3 p-4">
      <div>
        <h2 className="text-lg font-semibold">Kirim ke pemasok</h2>
        <p className="text-sm text-muted">Dokumen permintaan barang (PDF) dan pesan singkat. Aplikasi tidak mengirim otomatis; Anda yang menekan kirim.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void bagikan()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"><Share2 size={16} aria-hidden /> Bagikan dokumen PO</button>
        <a href={pdfUrl} target="_blank" rel="noopener" className={kelas}><Download size={16} aria-hidden /> Unduh PDF</a>
      </div>
      <label className="block text-sm font-medium" htmlFor="teks-po">Pesan (boleh diubah)</label>
      <textarea id="teks-po" rows={9} value={teks} onChange={(e) => setTeks(e.target.value)} className="w-full rounded-xl border border-line bg-surface p-3 text-sm" />
      {wa ? (
        <a href={wa.url} target="_blank" rel="noopener" className={kelas}><MessageCircle size={16} aria-hidden /> Buka WhatsApp dengan teks ini</a>
      ) : (
        <p className="text-sm text-muted">Nomor telepon pemasok belum diisi atau tidak valid, jadi tombol WhatsApp tidak tersedia. Isi di menu Pemasok.</p>
      )}
      {wa?.dipangkas && <p className="text-xs text-warn">Teks terlalu panjang untuk tautan WhatsApp dan dipotong. Pakai Bagikan dokumen PO.</p>}
      {info && <p role="status" className="text-sm text-warn">{info}</p>}
      <p className="text-xs text-muted">WhatsApp tidak bisa melampirkan PDF lewat tautan. Untuk mengirim PDF langsung, pakai Bagikan dokumen PO di HP lalu pilih WhatsApp.</p>
    </Kartu>
  );
}

"use client";

import { useActionState, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatTanggal } from "@/lib/format";
import { isiTemplat, tautanWa, usulTemplat, variabelPengingat, type KonteksPengingat } from "@/lib/pengingat/templat";
import { catatPengingat } from "./aksi";

type Templat = { id: string; kode: string; nama: string; isi: string };

export function PengingatWa({ konteks, templat }: { konteks: KonteksPengingat; templat: Templat[] }) {
  const usul = usulTemplat(konteks.faktur);
  const awal = templat.find((t) => t.kode === usul) ?? templat[0];
  const variabel = useMemo(() => variabelPengingat(konteks), [konteks]);
  const [tplId, setTplId] = useState(awal?.id ?? "");
  const [isi, setIsi] = useState(() => (awal ? isiTemplat(awal.isi, variabel) : ""));
  const [dibuka, setDibuka] = useState(false);
  const [s, aksi] = useActionState<Status, FormData>(catatPengingat, {});
  const { pelanggan } = konteks;

  if (!pelanggan.wa_nomor) return <Pesan nada="warn">Pelanggan ini belum punya nomor WhatsApp. Tambahkan di data pelanggan agar bisa mengirim pengingat.</Pesan>;
  if (!pelanggan.boleh_diingatkan) return <Pesan nada="info">Pelanggan ini ditandai tidak boleh diingatkan lewat WhatsApp.</Pesan>;
  if (!templat.length) return <Pesan nada="warn">Belum ada templat pesan aktif. Tambahkan di Pengaturan, Templat pesan.</Pesan>;

  const { url, dipangkas } = tautanWa(pelanggan.wa_nomor, isi);
  const ganti = (id: string) => { setTplId(id); const t = templat.find((x) => x.id === id); if (t) setIsi(isiTemplat(t.isi, variabel)); setDibuka(false); };
  const faktur0 = [...konteks.faktur].sort((a, b) => a.jatuh_tempo.localeCompare(b.jatuh_tempo))[0];
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">Kirim pengingat WhatsApp</h2>
      <Kartu className="space-y-3 p-4">
        {konteks.terakhir_diingatkan && <p className="text-sm text-muted">Terakhir diingatkan {formatTanggal(konteks.terakhir_diingatkan)}.</p>}
        <div className="space-y-1.5">
          <label htmlFor="tpl" className="block text-sm font-medium">Templat pesan</label>
          <select id="tpl" value={tplId} onChange={(e) => ganti(e.target.value)} className="block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-base">
            {templat.map((t) => <option key={t.id} value={t.id}>{t.nama}{t.kode === usul ? " (disarankan)" : ""}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pratinjau" className="block text-sm font-medium">Pratinjau pesan (boleh diubah)</label>
          <textarea id="pratinjau" value={isi} onChange={(e) => setIsi(e.target.value)} rows={8} className="block w-full rounded-md border border-line bg-surface p-3 text-base" />
        </div>
        {dipangkas && <Pesan nada="warn">Pesan terlalu panjang untuk tautan WhatsApp, jadi bagian akhirnya dipotong. Ringkas pesan bila perlu.</Pesan>}
        <div className="flex flex-wrap items-center gap-3">
          <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => setDibuka(true)} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-ink"><MessageCircle size={16} aria-hidden /> Buka WhatsApp</a>
          <form action={aksi} className="flex items-center gap-2">
            <input type="hidden" name="customer_id" value={pelanggan.id} /><input type="hidden" name="invoice_id" value={faktur0?.invoice_id ?? ""} />
            <input type="hidden" name="template_id" value={tplId} /><input type="hidden" name="isi" value={isi} />
            <Tombol type="submit" varian={dibuka ? "utama" : "sekunder"} menyimpan>Sudah saya kirim</Tombol>
          </form>
        </div>
        <p className="text-xs text-muted">Aplikasi hanya membuka WhatsApp dengan pesan terisi. Anda yang menekan kirim, lalu catat di sini bila sudah terkirim.</p>
        {s.error && <Pesan nada="crit">{s.error}</Pesan>}
        {s.ok && <Pesan nada="ok">Pengingat dicatat.</Pesan>}
      </Kartu>
    </section>
  );
}

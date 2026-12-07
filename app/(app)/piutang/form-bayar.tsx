"use client";

import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { catatPembayaran } from "./aksi";

type Faktur = { id: string; nomor: string; jatuh_tempo: string; sisa: number };

/** Bagi jumlah ke faktur dari yang paling lama jatuh tempo. */
export function alokasiOtomatis(jumlah: number, faktur: Faktur[]): Record<string, string> {
  let sisa = Math.max(0, jumlah);
  const out: Record<string, string> = {};
  for (const f of faktur) { const a = Math.min(sisa, f.sisa); out[f.id] = a > 0 ? String(a) : ""; sisa -= a; }
  return out;
}

export function FormBayar({ customerId, hariIni, faktur }: { customerId: string; hariIni: string; faktur: Faktur[] }) {
  const [s, aksi] = useActionState<Status, FormData>(catatPembayaran, {});
  const [tgl, setTgl] = useState(hariIni);
  const [metode, setMetode] = useState("transfer");
  const [jumlah, setJumlah] = useState("");
  const [catatan, setCatatan] = useState("");
  const [alok, setAlok] = useState<Record<string, string>>({});
  const e = s.errors ?? {};
  const total = Object.values(alok).reduce((a, v) => a + (Number(v) || 0), 0);
  const j = Number(jumlah) || 0;
  const lebih = j - total;
  return (
    <form action={aksi} noValidate className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify({ customer_id: customerId, tgl, metode, jumlah, catatan, alokasi: faktur.map((f) => ({ invoice_id: f.id, jumlah: alok[f.id] || 0 })) })} />
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      <Kartu className="p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <InputTeks id="tgl" type="date" label="Tanggal bayar" value={tgl} onChange={(ev) => setTgl(ev.target.value)} error={e.tgl} />
          <Isian id="metode" label="Metode" error={e.metode}>{(a) => (
            <select {...a} value={metode} onChange={(ev) => setMetode(ev.target.value)} className={kelasIsian}><option value="transfer">Transfer</option><option value="tunai">Tunai</option></select>)}</Isian>
          <InputTeks id="jumlah" type="number" inputMode="numeric" label="Jumlah diterima (Rp)" value={jumlah} onChange={(ev) => { setJumlah(ev.target.value); setAlok(alokasiOtomatis(Number(ev.target.value) || 0, faktur)); }} error={e.jumlah} />
          <div className="sm:col-span-3"><InputTeks id="catatan" label="Catatan" value={catatan} onChange={(ev) => setCatatan(ev.target.value)} error={e.catatan} /></div>
        </div>
      </Kartu>
      <Kartu className="p-4">
        <h2 className="mb-1 text-lg font-semibold">Alokasi ke faktur</h2>
        <p className="mb-3 text-sm text-muted">Otomatis ke faktur paling lama jatuh tempo; bisa diubah. Sisa yang tidak dialokasikan tersimpan sebagai saldo lebih bayar.</p>
        {!faktur.length ? <p className="text-muted">Tidak ada faktur terbuka. Seluruh jumlah menjadi saldo lebih bayar.</p> : (
          <ul className="space-y-3">
            {faktur.map((f, i) => (
              <li key={f.id} className="grid gap-3 sm:grid-cols-[1fr_12rem] sm:items-end">
                <p className="text-sm"><span className="font-medium">{f.nomor}</span><br /><span className="text-muted">Jatuh tempo {formatTanggal(f.jatuh_tempo)} · sisa {formatRupiah(f.sisa)}</span></p>
                <InputTeks id={`a-${i}`} type="number" inputMode="numeric" label="Dibayar (Rp)" value={alok[f.id] ?? ""} onChange={(ev) => setAlok((x) => ({ ...x, [f.id]: ev.target.value }))} error={e[`alokasi.${i}.jumlah`]} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm" role="status">Teralokasi {formatRupiah(total)}{j > 0 && lebih > 0 && <> · saldo lebih bayar {formatRupiah(lebih)}</>}{lebih < 0 && <span className="text-crit"> · alokasi melebihi jumlah diterima</span>}</p>
      </Kartu>
      <Tombol type="submit" menyimpan>Simpan pembayaran</Tombol>
    </form>
  );
}

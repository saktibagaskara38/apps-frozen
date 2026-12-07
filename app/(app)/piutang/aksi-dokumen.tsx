"use client";

import { useActionState, useState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { alokasikanSaldo, batalkanPembayaran } from "./aksi";

export function FormBatalBayar({ id, customerId }: { id: string; customerId: string }) {
  const [s, aksi] = useActionState<Status, FormData>(batalkanPembayaran, {});
  const [buka, setBuka] = useState(false);
  if (!buka) return <Tombol type="button" varian="polos" onClick={() => setBuka(true)}>Batalkan pembayaran…</Tombol>;
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="customer_id" value={customerId} />
      <div className="flex flex-wrap items-end gap-2">
        <InputTeks id={`alasan-${id}`} name="alasan" label="Alasan membatalkan pembayaran" error={s.errors?.alasan} className="min-w-0 flex-1 basis-56" />
        <Tombol type="submit" varian="bahaya" menyimpan>Batalkan</Tombol>
      </div>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
    </form>
  );
}

export function AlokasiSaldo({ customerId, pembayaran, faktur }: { customerId: string; pembayaran: Array<{ id: string; nomor: string }>; faktur: Array<{ id: string; nomor: string; sisa: number }> }) {
  const [s, aksi] = useActionState<Status, FormData>(alokasikanSaldo, {});
  return (
    <form action={aksi} className="space-y-2 rounded-lg border border-line bg-surface p-4">
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Isian id="al-pay" label="Dari pembayaran">{(a) => <select {...a} name="payment_id" className={kelasIsian}>{pembayaran.map((p) => <option key={p.id} value={p.id}>{p.nomor}</option>)}</select>}</Isian>
        <Isian id="al-inv" label="Ke faktur">{(a) => <select {...a} name="invoice_id" className={kelasIsian}>{faktur.map((f) => <option key={f.id} value={f.id}>{f.nomor} (sisa {f.sisa.toLocaleString("id-ID")})</option>)}</select>}</Isian>
        <InputTeks id="al-jml" name="jumlah" type="number" inputMode="numeric" label="Jumlah (Rp)" error={s.errors?.jumlah} />
      </div>
      <Tombol type="submit" menyimpan>Alokasikan</Tombol>
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}
      {s.ok && <Pesan nada="ok">Teralokasi.</Pesan>}
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { catatSaldoAwal } from "./aksi";

export function FormSaldoAwal({ customerId, proyek, hariIni }: { customerId: string; proyek: Array<{ id: string; nama: string }>; hariIni: string }) {
  const [s, aksi] = useActionState<Status, FormData>(catatSaldoAwal, {});
  const e = s.errors ?? {};
  return (
    <Kartu className="p-4">
      <form action={aksi} noValidate className="space-y-3" key={s.ok ? "ok" : "form"}>
        <input type="hidden" name="customer_id" value={customerId} />
        <div className="grid gap-3 sm:grid-cols-2">
          <InputTeks id="jumlah" name="jumlah" type="number" inputMode="numeric" label="Sisa tagihan (Rp)" error={e.jumlah} />
          <InputTeks id="tgl" name="tgl" type="date" label="Tanggal tagihan asli" defaultValue={hariIni} error={e.tgl} hint="Pakai tanggal nota lama bila ada, supaya umur piutang benar." />
          <InputTeks id="jatuh_tempo" name="jatuh_tempo" type="date" label="Jatuh tempo (opsional)" error={e.jatuh_tempo} hint="Kosong = tanggal tagihan ditambah tempo pelanggan." />
          {proyek.length > 0 && (
            <Isian id="site_id" label="Proyek (opsional)" error={e.site_id}>{(a) => (
              <select {...a} name="site_id" defaultValue="" className={kelasIsian}><option value="">Tanpa proyek</option>{proyek.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</select>)}</Isian>
          )}
          <InputTeks id="catatan" name="catatan" label="Catatan (opsional)" error={e.catatan} />
        </div>
        {s.error && <Pesan nada="crit">{s.error}</Pesan>}
        {s.ok && <Pesan nada="ok">Saldo awal tersimpan.</Pesan>}
        <Tombol type="submit" menyimpan>Simpan saldo awal</Tombol>
      </form>
    </Kartu>
  );
}

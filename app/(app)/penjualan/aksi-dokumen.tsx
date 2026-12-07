"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { batalkanFaktur, batalkanOrder, batalkanRetur, batalkanSuratJalan, setujuiOrder, terbitkanFaktur } from "./aksi";

const Galat = ({ s }: { s: Status }) => (s.error ? <Pesan nada="crit">{s.error}</Pesan> : null);

export function TombolSetujui({ id }: { id: string }) {
  const [s, aksi] = useActionState<Status, FormData>(setujuiOrder, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Tombol type="submit" menyimpan>Setujui order</Tombol>
      <Galat s={s} />
    </form>
  );
}

export function TombolFaktur({ deliveryNoteId }: { deliveryNoteId: string }) {
  const [s, aksi] = useActionState<Status, FormData>(terbitkanFaktur, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="delivery_note_id" value={deliveryNoteId} />
      <Tombol type="submit" menyimpan>Terbitkan faktur</Tombol>
      <p className="text-xs text-muted">Nilai dihitung dari berat timbang aktual. Faktur tidak bisa diubah setelah terbit, hanya dibatalkan dengan alasan.</p>
      <Galat s={s} />
    </form>
  );
}

function FormAlasan({ aksi, hidden, label, tombol }: { aksi: (p: Status, f: FormData) => Promise<Status>; hidden: Record<string, string>; label: string; tombol: string }) {
  const [s, act] = useActionState<Status, FormData>(aksi, {});
  return (
    <form action={act} className="space-y-2">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="flex flex-wrap items-end gap-2">
        <InputTeks id={`alasan-${hidden.id}`} name="alasan" label={label} error={s.errors?.alasan} className="min-w-0 flex-1 basis-56" />
        <Tombol type="submit" varian="bahaya" menyimpan>{tombol}</Tombol>
      </div>
      <Galat s={s} />
      {s.ok && <Pesan nada="ok">Dibatalkan.</Pesan>}
    </form>
  );
}
export const FormBatalOrder = ({ id }: { id: string }) => <FormAlasan aksi={batalkanOrder} hidden={{ id }} label="Alasan membatalkan order" tombol="Batalkan order" />;
export const FormBatalFaktur = ({ id }: { id: string }) => <FormAlasan aksi={batalkanFaktur} hidden={{ id }} label="Alasan membatalkan faktur" tombol="Batalkan faktur" />;
export const FormBatalSJ = ({ id, orderId }: { id: string; orderId: string }) => <FormAlasan aksi={batalkanSuratJalan} hidden={{ id, order_id: orderId }} label="Alasan membatalkan surat jalan (stok dikembalikan)" tombol="Batalkan surat jalan" />;
export const FormBatalRetur = ({ id, invoiceId }: { id: string; invoiceId: string }) => <FormAlasan aksi={batalkanRetur} hidden={{ id, invoice_id: invoiceId }} label="Alasan membatalkan retur" tombol="Batalkan retur" />;

"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Status } from "@/lib/aksi/util";
import { batalkanPenerimaan, batalkanPO, konfirmasiPenerimaan, pesanPO, salinPO, simpanHargaPenerimaan, simpanHargaPO } from "./aksi";

function Galat({ s }: { s: Status }) {
  return s.error ? <Pesan nada="crit">{s.error}</Pesan> : null;
}

export function TombolPesanPO({ id }: { id: string }) {
  const [s, aksi] = useActionState<Status, FormData>(pesanPO, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Tombol type="submit" menyimpan>Pesan ke pemasok</Tombol>
      <Galat s={s} />
    </form>
  );
}

export function TombolBatalPO({ id }: { id: string }) {
  const [s, aksi] = useActionState<Status, FormData>(batalkanPO, {});
  return (
    <form action={aksi} className="space-y-2" onSubmit={(e) => { if (!confirm("Batalkan PO ini?")) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <Tombol type="submit" varian="bahaya" menyimpan>Batalkan PO</Tombol>
      <Galat s={s} />
    </form>
  );
}

export function HargaItemPO({ poId, itemId, harga, satuan }: { poId: string; itemId: string; harga: number | null; satuan: string }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanHargaPO, {});
  return (
    <form action={aksi} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="po_id" value={poId} /><input type="hidden" name="item_id" value={itemId} />
      <InputTeks id={`harga-${itemId}`} name="harga" type="number" inputMode="numeric" label={`Harga beli / ${satuan}`} defaultValue={harga ?? ""} error={s.errors?.harga} className="w-44" />
      <Tombol type="submit" varian="sekunder" menyimpan>Simpan</Tombol>
      {s.ok && <span role="status" className="pb-3 text-sm text-ok">Tersimpan</span>}
      {s.error && <span role="alert" className="pb-3 text-sm text-crit">{s.error}</span>}
    </form>
  );
}

export function TombolKonfirmasi({ id }: { id: string }) {
  const [s, aksi] = useActionState<Status, FormData>(konfirmasiPenerimaan, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Tombol type="submit" menyimpan>Konfirmasi penerimaan</Tombol>
      <p className="text-xs text-muted">Setelah dikonfirmasi, batch dan stok tercatat serta HPP dihitung ulang.</p>
      <Galat s={s} />
    </form>
  );
}

export function FormBatalPenerimaan({ id, draft }: { id: string; draft: boolean }) {
  const [s, aksi] = useActionState<Status, FormData>(batalkanPenerimaan, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-2">
        <InputTeks id="alasan-batal" name="alasan" label={draft ? "Alasan membatalkan draft" : "Alasan membatalkan penerimaan"} error={s.errors?.alasan} className="min-w-0 flex-1 basis-56" />
        <Tombol type="submit" varian="bahaya" menyimpan>Batalkan</Tombol>
      </div>
      <Galat s={s} />
      {s.ok && <Pesan nada="ok">Dibatalkan.</Pesan>}
    </form>
  );
}

export function HargaPenerimaan({ receiptId, itemId, harga, ongkos, satuan }: { receiptId: string; itemId?: string; harga?: number | null; ongkos?: number; satuan?: string }) {
  const [s, aksi] = useActionState<Status, FormData>(simpanHargaPenerimaan, {});
  return (
    <form action={aksi} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="receipt_id" value={receiptId} />
      {itemId ? (
        <>
          <input type="hidden" name="item_id" value={itemId} />
          <InputTeks id={`h-${itemId}`} name="harga" type="number" inputMode="numeric" label={`Harga beli / ${satuan}`} defaultValue={harga ?? ""} error={s.errors?.harga} className="w-44" />
        </>
      ) : (
        <InputTeks id="ongkos" name="ongkos" type="number" inputMode="numeric" label="Ongkos angkut (Rp)" defaultValue={ongkos ?? 0} error={s.errors?.ongkos} className="w-44" />
      )}
      <Tombol type="submit" varian="sekunder" menyimpan>Simpan</Tombol>
      {s.ok && <span role="status" className="pb-3 text-sm text-ok">Tersimpan</span>}
      {s.error && <span role="alert" className="pb-3 text-sm text-crit">{s.error}</span>}
    </form>
  );
}

/** "Pesan lagi": salin PO ini menjadi PO draft baru dengan pemasok, barang, jumlah, dan harga yang sama. */
export function TombolPesanLagi({ id }: { id: string }) {
  const [s, aksi] = useActionState<Status, FormData>(salinPO, {});
  return (
    <form action={aksi} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Tombol type="submit" varian="sekunder" menyimpan>Pesan lagi (salin PO ini)</Tombol>
      <Galat s={s} />
    </form>
  );
}

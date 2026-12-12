"use client";

import { useActionState } from "react";
import { InputTeks, kelasIsian, Isian } from "@/components/ui/isian";
import { PilihBerkas } from "@/components/ui/berkas";
import { Kartu, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import type { Database } from "@/lib/supabase/database.types";
import { simpanPengaturan, type StatusPengaturan } from "./aksi";

type Baris = Database["public"]["Tables"]["settings"]["Row"];

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <Kartu className="p-4">
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">{judul}</legend>
        <div className="grid gap-4 sm:grid-cols-2">{children}</div>
      </fieldset>
    </Kartu>
  );
}

export function FormPengaturan({ awal }: { awal: Baris }) {
  const [s, aksi] = useActionState<StatusPengaturan, FormData>(simpanPengaturan, {});
  const e = s.errors ?? {};
  const t = (id: keyof Baris, label: string, extra: { type?: string; hint?: string; step?: string } = {}) => (
    <InputTeks id={id} name={id} label={label} defaultValue={String(awal[id] ?? "")} error={e[id]} {...extra} />
  );
  return (
    <form action={aksi} className="space-y-4" noValidate>
      {s.ok && <Pesan nada="ok">Pengaturan tersimpan.</Pesan>}
      {s.error && <Pesan nada="crit">{s.error}</Pesan>}

      <Bagian judul="Profil usaha">
        {t("nama_usaha", "Nama usaha")}
        {t("telp", "Telepon")}
        <div className="sm:col-span-2">{t("alamat", "Alamat")}</div>
        <Isian id="logo" label="Logo" hint="PNG, JPG, atau WebP, maksimal 1 MB." error={e.logo}>
          {(a) => <PilihBerkas {...a} name="logo" accept="image/png,image/jpeg,image/webp" />}
        </Isian>
        {awal.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={awal.logo_url} alt="Logo saat ini" className="h-16 w-auto self-end rounded border border-line bg-white p-1" />
        )}
      </Bagian>

      <Bagian judul="Pajak">
        <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
          <input type="checkbox" name="is_pkp" defaultChecked={awal.is_pkp} className="size-5" />
          <span className="text-sm font-medium">Usaha ini PKP (Pengusaha Kena Pajak)</span>
        </label>
        {t("npwp", "NPWP")}
        {t("tarif_ppn_persen", "Tarif PPN (%)", { type: "number" })}
        {t("dpp_faktor_pembilang", "Pembilang DPP", { type: "number", hint: "DPP = harga × pembilang ÷ penyebut (11/12)." })}
        {t("dpp_faktor_penyebut", "Penyebut DPP", { type: "number" })}
        {t("tarif_pph_final_permil", "PPh final (permil)", { type: "number", hint: "5 permil = 0,5%." })}
      </Bagian>

      <Bagian judul="Stok dan tagihan">
        <Isian id="timezone" label="Zona waktu" error={e.timezone}>
          {(a) => (
            <select {...a} name="timezone" defaultValue={awal.timezone} className={kelasIsian}>
              <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
              <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
              <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
            </select>
          )}
        </Isian>
        {t("suhu_maks_terima_c", "Suhu maksimal saat terima (°C)", { type: "number", step: "0.1" })}
        {t("ambang_umur_kuning_hari", "Ambang kuning (hari sebelum kedaluwarsa)", { type: "number" })}
        {t("ambang_umur_merah_hari", "Ambang merah (hari sebelum kedaluwarsa)", { type: "number" })}
        {t("ambang_tunggakan_hari", "Ambang tunggakan (hari lewat jatuh tempo)", { type: "number" })}
        {t("batas_diskon_persen", "Batas diskon tanpa persetujuan (%)", { type: "number", hint: "Order sales dengan harga di bawah standar lebih dari ini menunggu persetujuan admin atau owner." })}
        {t("batas_stok_belum_tercatat_rp", "Batas nilai stok belum tercatat per picking untuk gudang (Rp)", { type: "number", hint: "Di atas nilai jual ini, admin atau owner yang harus mengonfirmasi. 0 = gudang tidak boleh." })}
        {t("stok_belum_tercatat_sampai", "Masa peralihan stok belum tercatat sampai", { type: "date", hint: "Kosong = tanpa batas akhir. Setelah tanggal ini pilihan tidak muncul." })}
        <div className="sm:col-span-2">{t("info_pembayaran", "Info pembayaran di faktur", { hint: "Contoh: nama bank dan atas nama. Jangan isi data yang tidak ingin tercetak." })}</div>
      </Bagian>

      <Bagian judul="Awalan nomor dokumen">
        {t("prefix_po", "Pesanan pembelian")}
        {t("prefix_penerimaan", "Penerimaan barang")}
        {t("prefix_order", "Pesanan penjualan")}
        {t("prefix_surat_jalan", "Surat jalan")}
        {t("prefix_faktur", "Faktur")}
        {t("prefix_pembayaran", "Kuitansi")}
        {t("prefix_credit_note", "Nota kredit")}
      </Bagian>

      <Tombol type="submit" menyimpan>Simpan pengaturan</Tombol>
    </form>
  );
}

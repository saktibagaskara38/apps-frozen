import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import { FakturPdf, SuratJalanPdf } from "@/lib/pdf/dokumen";

const usaha = { nama_usaha: "Usaha Uji", alamat: "Jl. Contoh 1", telp: "0211234", npwp: null, is_pkp: false, info_pembayaran: "Transfer ke rekening contoh" };

describe("PDF dokumen", () => {
  it("membuat faktur PDF yang valid", async () => {
    const buf = await renderToBuffer(<FakturPdf usaha={usaha} pelanggan={{ nama: "Toko Uji", alamat: null }}
      faktur={{ nomor: "FKT-2026-0001", tgl: "2026-12-07", jatuh_tempo: "2026-12-21", subtotal: 100000, dpp: 0, ppn: 0, total: 100000, is_pkp: false, tarif_ppn: 12 }}
      baris={[{ deskripsi: "Nugget", nomor_batch: "B1", qty_dasar: 2, berat_gram: 0, pricing_unit: "pack", harga_satuan: 50000, jumlah: 100000 }]} />);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  });
  it("membuat surat jalan PDF yang valid", async () => {
    const buf = await renderToBuffer(<SuratJalanPdf usaha={usaha} sj={{ nomor: "SJ-1", tgl: "2026-12-07", nomor_order: "SO-1" }} pelanggan={{ nama: "Toko Uji", alamat: "Jl. A" }}
      baris={[{ nama: "Ayam", nomor_batch: "B2", kedaluwarsa: "2027-06-01", qty_dasar: 1, berat_gram: 10200 }]} />);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});

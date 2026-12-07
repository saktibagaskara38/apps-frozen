import { describe, expect, it } from "vitest";
import { kedaluwarsaOtomatis, nomorBatchOtomatis, susunSaran, teksPesananPO } from "@/lib/pembelian/restok";

const nama = new Map([["s1", "PT Sumber"], ["s2", "CV Laut"]]);
describe("susunSaran", () => {
  it("mengelompokkan per pemasok, memakai jumlah terakhir, dan melewati yang sudah dipesan", () => {
    const stok = [
      { product_id: "a", produk: "Nugget", sku: "N", min_stock: 30, saldo: 10 },
      { product_id: "b", produk: "Sosis", sku: "S", min_stock: 10, saldo: 50 },
      { product_id: "c", produk: "Udang", sku: "U", min_stock: 5, saldo: 0 },
      { product_id: "d", produk: "Otak", sku: "O", min_stock: 10, saldo: 2 },
      { product_id: "e", produk: "Baru", sku: "B", min_stock: 8, saldo: 3 },
    ];
    const riwayat = new Map([
      ["a", { supplier_id: "s1", qty: 100, harga: 31000 }],
      ["c", { supplier_id: "s2", qty: 4, harga: 80000 }],
      ["d", { supplier_id: "s1", qty: 20, harga: null }],
    ]);
    const r = susunSaran({ stok, riwayat, terbuka: new Set(["d"]), namaPemasok: nama });
    expect(r.map((g) => g.nama)).toEqual(["CV Laut", "PT Sumber", null]);
    expect(r[1]!.baris).toEqual([{ product_id: "a", produk: "Nugget", sku: "N", saldo: 10, min: 30, qty: 100, harga: 31000 }]);
    expect(r[0]!.baris[0]!.qty).toBe(10); // kebutuhan 2x5-0 lebih besar dari 4
    expect(r[2]!.baris[0]!.qty).toBe(13); // belum pernah dipesan: 2x8-3
  });
  it("tidak menyarankan produk tanpa minimum atau yang cukup", () => {
    const r = susunSaran({ stok: [{ product_id: "a", produk: "X", sku: "X", min_stock: 0, saldo: 0 }, { product_id: "b", produk: "Y", sku: "Y", min_stock: 5, saldo: 5 }], riwayat: new Map(), terbuka: new Set(), namaPemasok: nama });
    expect(r).toEqual([]);
  });
});
describe("isian otomatis penerimaan", () => {
  it("menghitung kedaluwarsa dan nomor batch", () => {
    expect(kedaluwarsaOtomatis("2026-12-07", 180)).toBe("2027-06-05");
    expect(kedaluwarsaOtomatis("2026-12-07", null)).toBe("");
    expect(nomorBatchOtomatis("NGT-500", "2026-12-07")).toBe("NGT-500-261207");
  });
});
describe("teksPesananPO", () => {
  it("memuat nomor, daftar barang, dan tenggat", () => {
    const t = teksPesananPO({ usaha: "Beku Jaya", nomor: "PO/2026/00002", pemasok: "PT Sumber", tgl: "2026-12-07", tiba: "2026-12-10", baris: [{ nama: "Nugget", sku: "N", qty: 100, satuan: "pack" }], formatTanggal: (x) => x, formatRupiah: (n) => `Rp${n}` });
    expect(t).toContain("No. PO: PO/2026/00002");
    expect(t).toContain("1. Nugget (N): 100 pack");
    expect(t).toContain("paling lambat 2026-12-10");
    expect(t).not.toContain("@");
  });
});

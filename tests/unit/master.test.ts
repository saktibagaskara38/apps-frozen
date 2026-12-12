import { describe, expect, it } from "vitest";
import { bacaCsv, buatCsv, csvKeObjek } from "@/lib/csv/csv";
import { normalisasiWa } from "@/lib/format/telepon";
import { bacaMerek, periksaProduk } from "@/lib/validasi/impor";
import { skemaMerekProduk, skemaPelanggan, skemaProduk } from "@/lib/validasi/master";

describe("normalisasi nomor WhatsApp", () => {
  it.each([
    ["0812-3456-7890", "6281234567890"], ["+62 812 3456 7890", "6281234567890"],
    ["6281234567890", "6281234567890"], ["81234567890", "6281234567890"],
  ])("%s -> %s", (a, b) => expect(normalisasiWa(a)).toBe(b));
  it.each(["", "abc", "0812", "+1 555 123 4567", "08123456789012345678"])("menolak %s", (a) => expect(normalisasiWa(a)).toBeNull());
});

describe("CSV", () => {
  it("membaca kutip, koma di dalam sel, dan baris baru di dalam sel", () => {
    expect(bacaCsv('a,b\r\n"x, y","baris\n2"\r\n')).toEqual([["a", "b"], ["x, y", "baris\n2"]]);
  });
  it("mengenali pemisah titik koma dan membuang BOM", () => {
    expect(bacaCsv("﻿sku;nama\nA1;Nugget\n")).toEqual([["sku", "nama"], ["A1", "Nugget"]]);
  });
  it("memberi nomor baris berkas mulai 2", () => {
    const r = csvKeObjek("sku,nama\nA1,x\n\nA2,y\n");
    expect(r.baris.map((b) => b.no)).toEqual([2, 3]);
  });
  it("menulis CSV dan menetralkan rumus", () => {
    expect(buatCsv(["a"], [["=1+1"], ['x"y']])).toBe("a\r\n'=1+1\r\n\"x\"\"y\"\r\n");
  });
});

const produkDasar = { sku: "ng-01", nama: "Nugget Ayam", category_id: "", tracking: "fixed", pricing_unit: "pack", isi_per_karton: "", shelf_life_days: "365", min_stock: "10", izin_edar_bpom: "", halal_no: "", aktif: "on" };
describe("validasi produk", () => {
  it("menerima produk sah, SKU dibesarkan, kosong jadi null", () => {
    const r = skemaProduk.parse(produkDasar);
    expect(r.sku).toBe("NG-01"); expect(r.category_id).toBeNull(); expect(r.izin_edar_bpom).toBeNull(); expect(r.aktif).toBe(true);
  });
  it("menolak berat variabel dihargai per pack dan berat tetap per kg", () => {
    expect(skemaProduk.safeParse({ ...produkDasar, tracking: "catch_weight", pricing_unit: "pack" }).success).toBe(false);
    expect(skemaProduk.safeParse({ ...produkDasar, pricing_unit: "kg" }).success).toBe(false);
  });
  it("harga per karton butuh isi per karton minimal 2", () => {
    expect(skemaProduk.safeParse({ ...produkDasar, pricing_unit: "karton" }).success).toBe(false);
    expect(skemaProduk.safeParse({ ...produkDasar, pricing_unit: "karton", isi_per_karton: "12" }).success).toBe(true);
  });
});

describe("validasi pelanggan", () => {
  const dasar = { nama: "Toko Maju", tipe: "toko", price_list_id: "", sales_user_id: "", limit_kredit: "5000000", tempo_hari: "14", alamat: "", telp: "", wa_nomor: "0812-3456-7890", aktif: "on" };
  it("menormalkan nomor WhatsApp", () => expect(skemaPelanggan.parse(dasar).wa_nomor).toBe("6281234567890"));
  it("menolak nomor tidak valid dengan petunjuk perbaikan", () => {
    const r = skemaPelanggan.safeParse({ ...dasar, wa_nomor: "123" });
    expect(!r.success && r.error.issues[0]?.message).toMatch(/awalan 08 atau 62/);
  });
  it("menolak limit negatif", () => expect(skemaPelanggan.safeParse({ ...dasar, limit_kredit: "-1" }).success).toBe(false));
});

import { bacaBeratKg } from "@/lib/format/berat";
import { periksaBeratItem, skemaPenerimaan, skemaPO } from "@/lib/validasi/pembelian";

describe("daftar berat karton", () => {
  it("membaca kg dengan koma, titik, dan baris baru menjadi gram", () => {
    expect(bacaBeratKg("10,2\n9.85 11\n12,000kg")).toEqual({ gram: [10200, 9850, 11000, 12000], galat: null });
  });
  it("menolak teks, nol, dan berat tak masuk akal", () => {
    expect(bacaBeratKg("10,2 abc").galat).toMatch(/bukan angka/);
    expect(bacaBeratKg("0").galat).toMatch(/lebih dari 0/);
    expect(bacaBeratKg("500").galat).toMatch(/terlalu besar/);
  });
  it("jumlah berat harus sama dengan karton diterima (dikurangi ditolak)", () => {
    const dasar = { qty_diterima_dasar: 3, qty_ditolak_dasar: 1, berat_text: "10 11" };
    expect(periksaBeratItem("catch_weight", dasar)).toEqual({ gram: [10000, 11000], galat: null, rata: false });
    expect(periksaBeratItem("catch_weight", { ...dasar, berat_text: "10" }).galat).toMatch(/2 karton/);
    expect(periksaBeratItem("fixed", { ...dasar, berat_text: "" })).toEqual({ gram: null, galat: null, rata: false });
  });
  it("mode berat total membagi rata dan menandai rata-rata", () => {
    const r = periksaBeratItem("catch_weight", { qty_diterima_dasar: 3, qty_ditolak_dasar: 0, berat_text: "", berat_mode: "total", berat_total_text: "10" });
    expect(r).toEqual({ gram: [3334, 3333, 3333], galat: null, rata: true });
    expect(periksaBeratItem("catch_weight", { qty_diterima_dasar: 3, qty_ditolak_dasar: 0, berat_text: "", berat_mode: "total", berat_total_text: "" }).galat).not.toBeNull();
    // karton ditolak tidak ikut dibagi
    expect(periksaBeratItem("catch_weight", { qty_diterima_dasar: 3, qty_ditolak_dasar: 1, berat_text: "", berat_mode: "total", berat_total_text: "20" }).gram).toEqual([10000, 10000]);
  });
});

describe("validasi pembelian", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("PO menolak produk kembar dan daftar kosong", () => {
    const dasar = { supplier_id: id, tgl: "2026-12-07", tgl_perkiraan_tiba: "", catatan: "", items: [{ product_id: id, brand_id: id, qty: "5", harga: "" }] };
    expect(skemaPO.safeParse(dasar).success).toBe(true);
    expect(skemaPO.safeParse({ ...dasar, items: [] }).success).toBe(false);
    expect(skemaPO.safeParse({ ...dasar, items: [dasar.items[0], dasar.items[0]] }).success).toBe(false);
  });
  it("PO mewajibkan merek; produk sama dengan merek berbeda boleh", () => {
    const dasar = { supplier_id: id, tgl: "2026-12-07", tgl_perkiraan_tiba: "", catatan: "" };
    const lain = "22222222-2222-4222-8222-222222222222";
    expect(skemaPO.safeParse({ ...dasar, items: [{ product_id: id, qty: "5", harga: "" }] }).success).toBe(false);
    expect(skemaPO.safeParse({ ...dasar, items: [{ product_id: id, brand_id: id, qty: "5", harga: "" }, { product_id: id, brand_id: lain, qty: "2", harga: "" }] }).success).toBe(true);
  });
  const item = { product_id: id, brand_id: id, nomor_batch: "B1", tgl_produksi: "", tgl_kedaluwarsa: "2027-06-01", suhu_terima_c: "-19,5", kondisi_kemasan: "baik", location_id: id, qty_diterima_dasar: "10", qty_ditolak_dasar: "0", berat_text: "", harga: "" };
  const terima = { supplier_id: id, tgl: "2026-12-07", ongkos: "", items: [item] };
  it("penerimaan membaca suhu berkoma dan menolak ditolak > datang", () => {
    const r = skemaPenerimaan.parse(terima);
    expect(r.items[0]?.suhu_terima_c).toBe(-19.5);
    expect(skemaPenerimaan.safeParse({ ...terima, items: [{ ...item, qty_ditolak_dasar: "11" }] }).success).toBe(false);
  });
  it("penerimaan menolak kedaluwarsa sebelum produksi dan batch kosong", () => {
    expect(skemaPenerimaan.safeParse({ ...terima, items: [{ ...item, tgl_produksi: "2027-07-01" }] }).success).toBe(false);
    expect(skemaPenerimaan.safeParse({ ...terima, items: [{ ...item, nomor_batch: " " }] }).success).toBe(false);
  });
});

import { hariIniDi } from "@/lib/format/tanggal-lokal";
describe("tanggal lokal usaha", () => {
  it("memakai zona waktu usaha, bukan UTC", () => {
    const t = new Date("2026-12-07T20:00:00Z"); // 03:00 WIB tanggal 8
    expect(hariIniDi("Asia/Jakarta", t)).toBe("2026-12-08");
    expect(hariIniDi("UTC", t)).toBe("2026-12-07");
  });
});

describe("merek produk", () => {
  const id1 = "11111111-1111-4111-8111-111111111111", id2 = "22222222-2222-4222-8222-222222222222";
  it("wajib minimal satu merek", () => expect(skemaMerekProduk.safeParse([]).success).toBe(false));
  it("boleh lebih dari satu merek dan membuang duplikat", () => {
    const r = skemaMerekProduk.parse([id1, id2, id1]);
    expect(r).toEqual([id1, id2]);
  });
  it("menolak id merek tidak valid", () => expect(skemaMerekProduk.safeParse(["x"]).success).toBe(false));
  it("impor CSV: merek dipisah titik koma, duplikat dibuang", () => expect(bacaMerek(" Fiesta ; belfoods|FIESTA ")).toEqual(["Fiesta", "belfoods"]));
  it("impor CSV: baris tanpa merek ditolak", () => {
    const dasar = { sku: "NG-01", nama: "Nugget", tracking: "tetap", satuan_harga: "pack" };
    expect(periksaProduk({ ...dasar, merek: "" }, new Map()).error).toMatch(/Merek wajib/);
    expect(periksaProduk({ ...dasar, merek: "A;B" }, new Map()).data?.merek).toEqual(["A", "B"]);
  });
});

describe("validasi proyek pelanggan", () => {
  it("nama wajib 2–80 karakter, alamat opsional", async () => {
    const { skemaProyek } = await import("@/lib/validasi/master");
    expect(skemaProyek.safeParse({ nama: "A", alamat: "" }).success).toBe(false);
    const r = skemaProyek.safeParse({ nama: " BBE ", alamat: "" });
    expect(r.success && r.data).toEqual({ nama: "BBE", alamat: null });
  });
});

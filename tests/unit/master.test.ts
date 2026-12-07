import { describe, expect, it } from "vitest";
import { bacaCsv, buatCsv, csvKeObjek } from "@/lib/csv/csv";
import { normalisasiWa } from "@/lib/format/telepon";
import { skemaPelanggan, skemaProduk } from "@/lib/validasi/master";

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

import { describe, expect, it } from "vitest";
import { perkiraanBeratGram, skemaOrder, skemaPicking } from "@/lib/validasi/penjualan";

const id = "3f2c1b9e-6a47-4d2a-9c11-0e5d8f7a1b22";
const id2 = "4f2c1b9e-6a47-4d2a-9c11-0e5d8f7a1b22";

describe("validasi order", () => {
  it("menerima order sah", () => {
    const r = skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", catatan: "", items: [{ product_id: id, brand_id: id, qty: "3", berat_kg_text: "" }] });
    expect(r.success).toBe(true);
    if (r.success) { expect(r.data.items[0]?.qty).toBe(3); expect(r.data.catatan).toBeNull(); }
  });
  it("menolak order tanpa barang, jumlah nol, dan produk dobel", () => {
    expect(skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", items: [] }).success).toBe(false);
    expect(skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", items: [{ product_id: id, brand_id: id, qty: "0" }] }).success).toBe(false);
    const dobel = skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", items: [{ product_id: id, brand_id: id, qty: 1 }, { product_id: id, brand_id: id, qty: 2 }] });
    expect(dobel.success).toBe(false);
  });
  it("order wajib memilih merek; merek berbeda untuk produk sama boleh", () => {
    expect(skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", items: [{ product_id: id, qty: 1 }] }).success).toBe(false);
    expect(skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", items: [{ product_id: id, brand_id: id, qty: 1 }, { product_id: id, brand_id: id2, qty: 2 }] }).success).toBe(true);
  });

  it("proyek opsional dan harus uuid", () => {
    const dasar = { customer_id: id, tgl: "2026-12-07", items: [{ product_id: id, brand_id: id, qty: 1 }] };
    const kosong = skemaOrder.safeParse({ ...dasar, site_id: "" });
    expect(kosong.success && kosong.data.site_id).toBeNull();
    expect(skemaOrder.safeParse({ ...dasar, site_id: id2 }).success).toBe(true);
    expect(skemaOrder.safeParse({ ...dasar, site_id: "bukan-uuid" }).success).toBe(false);
  });
  it("menolak pelanggan kosong", () => {
    expect(skemaOrder.safeParse({ customer_id: "", tgl: "2026-12-07", items: [{ product_id: id, brand_id: id, qty: 1 }] }).success).toBe(false);
  });
});

describe("perkiraan berat", () => {
  it("kosong berarti null, koma dibaca desimal", () => {
    expect(perkiraanBeratGram("")).toEqual({ gram: null, galat: null });
    expect(perkiraanBeratGram("25,5")).toEqual({ gram: 25500, galat: null });
  });
  it("menolak lebih dari satu angka dan teks bukan angka", () => {
    expect(perkiraanBeratGram("10 12").galat).not.toBeNull();
    expect(perkiraanBeratGram("abc").galat).not.toBeNull();
  });
});

describe("validasi picking", () => {
  it("menolak daftar kosong, menerima pick sah", () => {
    expect(skemaPicking.safeParse({ order_id: id, picks: [] }).success).toBe(false);
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ order_item_id: id2, batch_id: id, qty_dasar: "2" }] }).success).toBe(true);
  });
});

describe("picking stok belum tercatat", () => {
  const dasar = { order_item_id: id, qty_dasar: 3 };
  it("menerima pick tanpa batch bila ada alasan stok belum tercatat", () => {
    const r = skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, belum_tercatat: { alasan: "Ada di rak, belum dicatat" } }] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.picks[0]?.belum_tercatat?.tgl_kedaluwarsa).toBe("");
  });
  it("menolak alasan kosong atau pendek", () => {
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, belum_tercatat: { alasan: "" } }] }).success).toBe(false);
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, belum_tercatat: { alasan: "ab" } }] }).success).toBe(false);
  });
  it("menolak pick tanpa batch dan tanpa stok belum tercatat", () => {
    expect(skemaPicking.safeParse({ order_id: id, picks: [dasar] }).success).toBe(false);
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, batch_id: id2 }] }).success).toBe(true);
  });
});

describe("ubah harga pada order", () => {
  const item = { product_id: id, brand_id: id, qty: 1 };
  const order = (it: object) => skemaOrder.safeParse({ customer_id: id, tgl: "2026-12-07", items: [{ ...item, ...it }] });
  it("harga kosong berarti pakai harga standar", () => {
    const r = order({ harga_ubah: "" });
    expect(r.success && r.data.items[0]?.harga_ubah).toBeNull();
  });
  it("harga lain wajib beralasan minimal 3 karakter", () => {
    expect(order({ harga_ubah: "95000" }).success).toBe(false);
    expect(order({ harga_ubah: "95000", alasan_harga: "ab" }).success).toBe(false);
    const ok = order({ harga_ubah: "95000", alasan_harga: "nego langganan" });
    expect(ok.success && ok.data.items[0]?.harga_ubah).toBe(95000);
  });
  it("menolak harga negatif", () => {
    expect(order({ harga_ubah: "-1", alasan_harga: "nego langganan" }).success).toBe(false);
  });
});

describe("picking terima dari pemasok", () => {
  const dasar = { order_item_id: id, qty_dasar: 4 };
  const terima = { supplier_id: id2, harga_beli: "40000", tgl_kedaluwarsa: "2027-01-31", nomor_batch: "" };
  it("menerima pick tanpa batch bila data terima lengkap", () => {
    const r = skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, terima }] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.picks[0]?.terima?.harga_beli).toBe(40000);
  });
  it("menolak harga beli kosong, tanggal kosong, atau pemasok tidak valid", () => {
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, terima: { ...terima, harga_beli: "0" } }] }).success).toBe(false);
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, terima: { ...terima, tgl_kedaluwarsa: "" } }] }).success).toBe(false);
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, terima: { ...terima, supplier_id: "x" } }] }).success).toBe(false);
  });
  it("menolak dua sumber sekaligus", () => {
    expect(skemaPicking.safeParse({ order_id: id, picks: [{ ...dasar, terima, belum_tercatat: { alasan: "stok lama" } }] }).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { alokasiOtomatis } from "@/app/(app)/piutang/form-bayar";
import { beratReturGram, skemaPembayaran, skemaRetur, skemaTemplat } from "@/lib/validasi/keuangan";

const id = "3f2c1b9e-6a47-4d2a-9c11-0e5d8f7a1b22";
const fk = (n: string, sisa: number) => ({ id: n, nomor: n, jatuh_tempo: "2026-12-01", sisa });

describe("alokasi otomatis", () => {
  it("membagi ke faktur tertua dulu, sisa dibiarkan", () => {
    expect(alokasiOtomatis(250, [fk("a", 100), fk("b", 100), fk("c", 100)])).toEqual({ a: "100", b: "100", c: "50" });
    expect(alokasiOtomatis(50, [fk("a", 100), fk("b", 100)])).toEqual({ a: "50", b: "" });
    expect(alokasiOtomatis(500, [fk("a", 100)])).toEqual({ a: "100" });
  });
});

describe("validasi pembayaran", () => {
  const dasar = { customer_id: id, tgl: "2026-12-07", metode: "transfer", jumlah: "1000", alokasi: [{ invoice_id: id, jumlah: "400" }] };
  it("menerima pembayaran sah", () => expect(skemaPembayaran.safeParse(dasar).success).toBe(true));
  it("menolak alokasi melebihi jumlah, jumlah nol, dan metode asing", () => {
    expect(skemaPembayaran.safeParse({ ...dasar, alokasi: [{ invoice_id: id, jumlah: 1500 }] }).success).toBe(false);
    expect(skemaPembayaran.safeParse({ ...dasar, jumlah: "0" }).success).toBe(false);
    expect(skemaPembayaran.safeParse({ ...dasar, metode: "kartu" }).success).toBe(false);
  });
});

describe("validasi retur dan templat", () => {
  it("retur butuh alasan dan nasib yang dikenal", () => {
    expect(skemaRetur.safeParse({ invoice_id: id, alasan: "rusak", items: [{ invoice_item_id: id, qty: "1", nasib: "dibuang" }] }).success).toBe(true);
    expect(skemaRetur.safeParse({ invoice_id: id, alasan: "bosan", items: [] }).success).toBe(false);
    expect(skemaRetur.safeParse({ invoice_id: id, alasan: "rusak", items: [{ invoice_item_id: id, qty: "1", nasib: "dijual" }] }).success).toBe(false);
  });
  it("berat retur kosong = null, koma desimal", () => {
    expect(beratReturGram("")).toEqual({ gram: null, galat: null });
    expect(beratReturGram("10,2")).toEqual({ gram: 10200, galat: null });
  });
  it("templat menolak variabel salah ketik dan kode berhuruf besar", () => {
    const t = { kode: "uji_1", nama: "Uji", isi: "Halo {nama_pelanggan}, sisa {sisa}.", aktif: "on", urutan: "5" };
    expect(skemaTemplat.safeParse(t).success).toBe(true);
    expect(skemaTemplat.safeParse({ ...t, isi: "Halo {nama_plgn}, sisa {sisa}." }).success).toBe(false);
    expect(skemaTemplat.safeParse({ ...t, kode: "Uji 1" }).success).toBe(false);
  });
});

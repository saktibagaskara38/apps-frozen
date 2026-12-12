import { describe, expect, it } from "vitest";
import { catatGagal, menitTunggu, resetPercobaan, sisaPercobaan } from "@/lib/auth/batas-percobaan";
import { PERAN, adalahPeran, aksiCepat, bolehMengakses, navLainnya, navUntuk, navUtama } from "@/lib/auth/peran";
import { tujuanAman } from "@/lib/auth/tujuan";
import { skemaPengaturan } from "@/lib/validasi/pengaturan";
import { skemaMasuk, skemaSandiBaru } from "@/lib/validasi/sandi";

describe("navigasi per peran", () => {
  it("hanya owner melihat Pengaturan", () => {
    for (const p of PERAN) expect(navUntuk(p).some((i) => i.href === "/pengaturan")).toBe(p === "owner");
  });
  it("sales dan gudang tidak melihat Keuangan atau Laporan", () => {
    for (const p of ["sales", "gudang"] as const) {
      const h = navUntuk(p).map((i) => i.href);
      expect(h).not.toContain("/laporan");
      expect(h).not.toContain("/biaya");
    }
  });
  it("navigasi bawah memuat tiga tujuan dan sisanya di Menu", () => {
    for (const p of PERAN) {
      expect(navUtama(p)).toHaveLength(3);
      expect(navUtama(p).length + navLainnya(p).length).toBe(navUntuk(p).length);
    }
  });
  it("gudang menemukan Pembelian di Menu dan tidak punya Piutang", () => {
    const h = navLainnya("gudang").map((i) => i.href);
    expect(h).toContain("/pembelian");
    expect(h).not.toContain("/piutang");
  });
  it("pintasan tombol + mengikuti peran", () => {
    expect(aksiCepat("sales").map((a) => a.ikon)).toEqual(["order", "bayar"]);
    expect(aksiCepat("gudang").map((a) => a.ikon)).toEqual(["terima"]);
  });
  it("akses jalur dibatasi menurut peran", () => {
    expect(bolehMengakses("sales", "/pengaturan/pengguna")).toBe(false);
    expect(bolehMengakses("owner", "/pengaturan/pengguna")).toBe(true);
    expect(bolehMengakses("sales", "/penjualan/baru")).toBe(true);
  });
  it("adalahPeran menolak nilai asing", () => {
    expect(adalahPeran("owner")).toBe(true);
    expect(adalahPeran("root")).toBe(false);
    expect(adalahPeran(null)).toBe(false);
  });
});

describe("tujuan setelah masuk", () => {
  it("menerima jalur dalam aplikasi", () => expect(tujuanAman("/penjualan?x=1")).toBe("/penjualan?x=1"));
  it("menolak alamat luar dan jalur masuk", () => {
    for (const v of ["https://jahat.example", "//jahat.example", "/masuk", "javascript:1", null, undefined, 5]) expect(tujuanAman(v)).toBe("/");
  });
});

describe("validasi sandi", () => {
  it("menolak sandi pendek, tanpa angka, atau tanpa huruf", () => {
    for (const sandi of ["abc123", "abcdefghijkl", "1234567890"]) {
      expect(skemaSandiBaru.safeParse({ sandi, ulangi: sandi }).success).toBe(false);
    }
  });
  it("menerima sandi sah dan menolak pengulangan berbeda", () => {
    expect(skemaSandiBaru.safeParse({ sandi: "abcdefgh12", ulangi: "abcdefgh12" }).success).toBe(true);
    expect(skemaSandiBaru.safeParse({ sandi: "abcdefgh12", ulangi: "abcdefgh13" }).success).toBe(false);
  });
  it("email masuk dinormalkan", () => {
    const r = skemaMasuk.parse({ email: "  A@B.ID ", sandi: "x" });
    expect(r.email).toBe("a@b.id");
  });
});

describe("pembatas percobaan masuk", () => {
  it("memblokir setelah 5 gagal dan pulih setelah jendela habis", () => {
    const k = "uji|1.1.1.1";
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) catatGagal(k, t0 + i);
    expect(sisaPercobaan(k, t0 + 10)).toBe(0);
    expect(menitTunggu(k, t0 + 10)).toBeGreaterThan(0);
    expect(sisaPercobaan(k, t0 + 16 * 60 * 1000)).toBe(5);
  });
  it("reset menghapus hitungan", () => {
    const k = "uji2|2.2.2.2";
    catatGagal(k);
    resetPercobaan(k);
    expect(sisaPercobaan(k)).toBe(5);
  });
});

describe("validasi pengaturan", () => {
  const dasar = {
    nama_usaha: "Usaha Uji", alamat: "", telp: "", is_pkp: false, npwp: "", tarif_ppn_persen: "12",
    dpp_faktor_pembilang: "11", dpp_faktor_penyebut: "12", tarif_pph_final_permil: "5", timezone: "Asia/Jakarta",
    ambang_umur_kuning_hari: "30", ambang_umur_merah_hari: "14", ambang_tunggakan_hari: "14", suhu_maks_terima_c: "-18", batas_diskon_persen: "5", batas_stok_belum_tercatat_rp: "2000000", stok_belum_tercatat_sampai: "",
    info_pembayaran: "", prefix_po: "po", prefix_penerimaan: "GR", prefix_order: "SO", prefix_surat_jalan: "SJ",
    prefix_faktur: "FKT", prefix_pembayaran: "KWT", prefix_credit_note: "CN",
  };
  it("menerima isian sah dan membesarkan awalan", () => {
    const r = skemaPengaturan.safeParse(dasar);
    expect(r.success && r.data.prefix_po).toBe("PO");
  });
  it("menolak ambang merah lebih besar dari kuning", () => {
    const r = skemaPengaturan.safeParse({ ...dasar, ambang_umur_merah_hari: "40" });
    expect(r.success).toBe(false);
  });
  it("menolak awalan bukan huruf dan suhu di atas 10", () => {
    expect(skemaPengaturan.safeParse({ ...dasar, prefix_faktur: "F-1" }).success).toBe(false);
    expect(skemaPengaturan.safeParse({ ...dasar, suhu_maks_terima_c: "20" }).success).toBe(false);
  });
});

import { bacaTampilan, peranEfektif } from "@/lib/auth/tampilan";

describe("mode lihat sebagai (owner)", () => {
  it("owner mengikuti cookie peran lain; nilai asing atau owner diabaikan", () => {
    expect(peranEfektif("owner", "gudang")).toBe("gudang");
    expect(peranEfektif("owner", "owner")).toBe("owner");
    expect(peranEfektif("owner", "root")).toBe("owner");
    expect(peranEfektif("owner", undefined)).toBe("owner");
  });
  it("peran selain owner tidak bisa naik lewat cookie", () => {
    for (const p of PERAN.filter((x) => x !== "owner")) expect(peranEfektif(p, "owner")).toBe(p);
    expect(peranEfektif("sales", "admin")).toBe("sales");
  });
  it("bacaTampilan hanya menerima peran selain owner", () => {
    expect(bacaTampilan("keuangan")).toBe("keuangan");
    expect(bacaTampilan("owner")).toBeUndefined();
    expect(bacaTampilan(null)).toBeUndefined();
  });
  it("Pengguna ada di navigasi owner saja", () => {
    for (const p of PERAN) expect(navUntuk(p).some((i) => i.href === "/pengaturan/pengguna")).toBe(p === "owner");
  });
});

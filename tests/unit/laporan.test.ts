import { describe, expect, it } from "vitest";
import { adalahLaporan, hitungPph, rentangValid, ringkasBulanan, teksCsv, teksSel } from "@/lib/laporan/data";

describe("laporan", () => {
  it("meringkas per bulan: laba kotor, laba bersih, bulan terurut", () => {
    const r = ringkasBulanan(
      [{ tgl: "2026-12-03", omzet: 1_000_000, hpp: 700_000 }, { tgl: "2026-11-30", omzet: 500_000, hpp: 300_000 }, { tgl: "2026-12-20", omzet: -100_000, hpp: -70_000 }],
      [{ tgl: "2026-12-05", nilai: 50_000 }], [{ tgl: "2026-12-06", nilai: 20_000 }],
    );
    expect(r.map((x) => x.bulan)).toEqual(["2026-11", "2026-12"]);
    expect(r[0]).toMatchObject({ penjualan: 500_000, hpp: 300_000, laba_kotor: 200_000, biaya: 0, kerugian: 0, laba_bersih: 200_000 });
    expect(r[1]).toMatchObject({ penjualan: 900_000, hpp: 630_000, laba_kotor: 270_000, biaya: 50_000, kerugian: 20_000, laba_bersih: 200_000 });
  });
  it("prive dicatat terpisah dan tidak mengurangi laba bersih", () => {
    const r = ringkasBulanan([{ tgl: "2026-12-03", omzet: 1_000_000, hpp: 700_000 }], [{ tgl: "2026-12-05", nilai: 50_000 }], [], [{ tgl: "2026-12-10", nilai: 2_000_000 }]);
    expect(r[0]).toMatchObject({ biaya: 50_000, laba_bersih: 250_000, prive: 2_000_000 });
  });
  it("pendapatan sewa dan laba ekspedisi masuk laba bersih", () => {
    const r = ringkasBulanan([{ tgl: "2026-12-03", omzet: 1_000_000, hpp: 700_000 }], [{ tgl: "2026-12-05", nilai: 50_000 }], [], [],
      [{ tgl: "2026-12-06", pendapatan: 2_500_000, biaya: 0 }, { tgl: "2026-12-07", pendapatan: 3_000_000, biaya: 1_900_000 }]);
    expect(r[0]).toMatchObject({ pendapatan_jasa: 5_500_000, biaya_jasa: 1_900_000, laba_bersih: 300_000 + 5_500_000 - 1_900_000 - 50_000 });
  });
  it("PPh final 0,5% dibulatkan setengah naik", () => {
    expect(hitungPph(10_000_000, 5)).toBe(50_000);
    expect(hitungPph(1_001, 5)).toBe(5); // 5,005 -> 5
    expect(hitungPph(1_100, 5)).toBe(6); // 5,5 -> 6
    expect(hitungPph(0, 5)).toBe(0);
  });
  it("memformat sel layar dan CSV (angka mentah)", () => {
    expect(teksSel({ kunci: "a", label: "A", tipe: "rupiah" }, 1250000)).toBe("Rp1.250.000");
    expect(teksSel({ kunci: "a", label: "A", tipe: "persen" }, 12.34)).toBe("12,3%");
    expect(teksSel({ kunci: "a", label: "A", tipe: "teks" }, null)).toBe("-");
    expect(teksCsv({ kunci: "a", label: "A", tipe: "rupiah" }, 1250000)).toBe("1250000");
  });
  it("memeriksa kode laporan dan tanggal", () => {
    expect(adalahLaporan("laba-rugi")).toBe(true); expect(adalahLaporan("x")).toBe(false);
    expect(rentangValid("2026-12-07")).toBe(true); expect(rentangValid("07-12-2026")).toBe(false);
  });
});

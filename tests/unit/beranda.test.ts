import { describe, expect, it } from "vitest";
import { deretHarian, kelompokAging, perubahanPersen, rupiahRingkas, tambahHari } from "@/lib/beranda/ringkasan";

describe("ringkasan beranda", () => {
  it("menambah hari melewati batas bulan dan tahun", () => {
    expect(tambahHari("2026-12-31", 1)).toBe("2027-01-01");
    expect(tambahHari("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("deret harian mengisi nol dan menjumlah per tanggal", () => {
    const d = deretHarian([{ tgl: "2026-12-07", omzet: "100" }, { tgl: "2026-12-07", omzet: 50 }, { tgl: "2026-12-05", omzet: 10 }, { tgl: null, omzet: 9 }], "2026-12-07", 3);
    expect(d).toEqual([{ tgl: "2026-12-05", nilai: 10 }, { tgl: "2026-12-06", nilai: 0 }, { tgl: "2026-12-07", nilai: 150 }]);
  });
  it("perubahan persen null bila pembanding nol", () => {
    expect(perubahanPersen(120, 100)).toBe(20);
    expect(perubahanPersen(50, 100)).toBe(-50);
    expect(perubahanPersen(10, 0)).toBeNull();
  });
  it("rupiah ringkas", () => {
    expect(rupiahRingkas(12_480_000)).toBe("Rp12,5 jt");
    expect(rupiahRingkas(1_250_000_000)).toBe("Rp1,3 M");
    expect(rupiahRingkas(950_000)).toBe("Rp950.000");
  });
  it("aging digabung menjadi empat kelompok", () => {
    const k = kelompokAging([
      { belum_jatuh_tempo: 5, hari_0_7: 1, hari_8_14: 2, hari_15_30: 3, hari_di_atas_30: 4 },
      { belum_jatuh_tempo: 5, hari_0_7: 0, hari_8_14: 0, hari_15_30: null, hari_di_atas_30: 6 },
    ]);
    expect(k.map((x) => x.nilai)).toEqual([10, 3, 3, 10]);
  });
});

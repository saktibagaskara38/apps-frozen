import { describe, expect, it } from "vitest";
import { bagiBeratTotal } from "@/lib/format/berat";
import { formatBerat, formatRupiah, formatTanggal } from "@/lib/format";

describe("format", () => {
  it("rupiah", () => {
    expect(formatRupiah(1250000)).toBe("Rp1.250.000");
    expect(formatRupiah(-5000)).toBe("-Rp5.000");
    expect(formatRupiah(0)).toBe("Rp0");
  });
  it("berat", () => {
    expect(formatBerat(12400)).toBe("12,4 kg");
  });
  it("tanggal", () => {
    expect(formatTanggal(new Date(2026, 11, 7))).toBe("7 Des 2026");
  });
});

describe("bagi berat total", () => {
  it("membagi rata dan jumlahnya persis sama dengan total", () => {
    const r = bagiBeratTotal("252,5", 25);
    expect(r.galat).toBeNull();
    expect(r.gram).toHaveLength(25);
    expect(r.gram.reduce((a, g) => a + g, 0)).toBe(252500);
    expect(Math.max(...r.gram) - Math.min(...r.gram)).toBeLessThanOrEqual(1);
  });
  it("membagikan sisa gram ke karton pertama", () => {
    expect(bagiBeratTotal("10", 3).gram).toEqual([3334, 3333, 3333]);
  });
  it("menolak total kosong, bukan angka, nol, atau karton nol", () => {
    expect(bagiBeratTotal("", 3).galat).not.toBeNull();
    expect(bagiBeratTotal("abc", 3).galat).not.toBeNull();
    expect(bagiBeratTotal("0", 3).galat).not.toBeNull();
    expect(bagiBeratTotal("10", 0).galat).not.toBeNull();
  });
  it("menolak rata-rata yang tidak masuk akal", () => {
    expect(bagiBeratTotal("1000", 2).galat).not.toBeNull();
    expect(bagiBeratTotal("0,001", 3).galat).not.toBeNull();
  });
});

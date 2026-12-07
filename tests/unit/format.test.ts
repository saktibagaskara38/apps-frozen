import { describe, expect, it } from "vitest";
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

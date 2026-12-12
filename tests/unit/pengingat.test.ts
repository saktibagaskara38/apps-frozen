import { describe, expect, it } from "vitest";
import { daftarFaktur, rincianProyek, isiTemplat, tautanWa, usulTemplat, variabelPengingat, variabelTakDikenal, type FakturTagihan, type KonteksPengingat } from "@/lib/pengingat/templat";

const f = (n: number, jt: string, sisa = 100000, bayar = 0, telat = 0): FakturTagihan =>
  ({ invoice_id: `i${n}`, nomor: `FKT-${n}`, tgl: "2026-11-01", jatuh_tempo: jt, total: sisa + bayar, sudah_dibayar: bayar, sisa, hari_terlambat: telat });
const ctx = (faktur: FakturTagihan[]): KonteksPengingat => ({
  pelanggan: { id: "c", nama: "Toko Maju", wa_nomor: "6281234567890", boleh_diingatkan: true },
  usaha: { nama_usaha: "Frozen Jaya", info_pembayaran: "" }, faktur, total_sisa: faktur.reduce((a, x) => a + x.sisa, 0), terakhir_diingatkan: null,
});

describe("templat pengingat", () => {
  it("mengisi variabel dan merapikan spasi bila info pembayaran kosong", () => {
    const k = ctx([f(1, "2026-12-01", 250000)]);
    const t = isiTemplat("Halo {nama_pelanggan}, sisa {sisa}. {info_pembayaran} Terima kasih.", variabelPengingat(k));
    expect(t).toBe("Halo Toko Maju, sisa Rp250.000. Terima kasih.");
  });
  it("membiarkan variabel tak dikenal dan melaporkannya", () => {
    expect(isiTemplat("Halo {nama_plgn}", {})).toBe("Halo {nama_plgn}");
    expect(variabelTakDikenal("Halo {nama_plgn} {sisa}")).toEqual(["nama_plgn"]);
  });
  it("daftar faktur: lima tertua lalu ringkasan sisanya", () => {
    const banyak = Array.from({ length: 8 }, (_, i) => f(i + 1, `2026-11-${String(i + 10).padStart(2, "0")}`, 100000));
    const d = daftarFaktur([...banyak].reverse()).split("\n");
    expect(d).toHaveLength(6);
    expect(d[0]).toContain("FKT-1");
    expect(d[5]).toBe("- dan 3 faktur lain senilai Rp300.000");
  });
  it("mengusulkan templat sesuai kondisi", () => {
    expect(usulTemplat([f(1, "2026-12-20", 100, 0, -5)])).toBe("jatuh_tempo");
    expect(usulTemplat([f(1, "2026-12-01", 100, 0, 6)])).toBe("lewat_jatuh_tempo");
    expect(usulTemplat([f(1, "2026-10-01", 100, 0, 40)])).toBe("terlambat_lama");
    expect(usulTemplat([f(1, "2026-12-20", 100, 50, -1)])).toBe("kurang_bayar");
    expect(usulTemplat([f(1, "2026-12-01", 100, 0, 3), f(2, "2026-12-05", 100, 0, 1)])).toBe("terlambat_lama");
  });
  it("tautan WhatsApp di bawah 2000 karakter, teks panjang dipangkas", () => {
    const pendek = tautanWa("6281234567890", "Halo & terima kasih");
    expect(pendek.dipangkas).toBe(false);
    expect(pendek.url).toBe("https://wa.me/6281234567890?text=Halo%20%26%20terima%20kasih");
    const panjang = tautanWa("6281234567890", "Rincian tagihan ayam beku. ".repeat(200));
    expect(panjang.dipangkas).toBe(true);
    expect(panjang.url.length).toBeLessThan(2000);
  });
});

describe("proyek pada pengingat", () => {
  const f = (nomor: string, sisa: number, proyek: string | null): FakturTagihan => ({ invoice_id: nomor, nomor, tgl: "2026-12-01", jatuh_tempo: "2026-12-10", total: sisa, sudah_dibayar: 0, sisa, hari_terlambat: 0, proyek });
  it("daftar faktur memberi label proyek", () => {
    expect(daftarFaktur([f("FK-1", 1000, "BBE")])).toContain("(proyek BBE)");
    expect(daftarFaktur([f("FK-1", 1000, null)])).not.toContain("proyek");
  });
  it("rincian per proyek dijumlah dan kosong bila tak ada proyek", () => {
    expect(rincianProyek([f("A", 1000, null), f("B", 2000, null)])).toEqual([]);
    expect(rincianProyek([f("A", 1000, "BBE"), f("B", 2000, "BBE"), f("C", 500, null)]))
      .toEqual([{ proyek: "BBE", sisa: 3000, jumlah: 2 }, { proyek: "Tanpa proyek", sisa: 500, jumlah: 1 }]);
  });
});

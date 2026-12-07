export type Nada = "ok" | "warn" | "crit" | "info";

export const STATUS_PO: Record<string, { label: string; nada: Nada }> = {
  draft: { label: "Draft", nada: "info" }, dipesan: { label: "Dipesan", nada: "info" },
  sebagian: { label: "Diterima sebagian", nada: "warn" }, selesai: { label: "Selesai", nada: "ok" }, batal: { label: "Batal", nada: "crit" },
};
export const STATUS_PENERIMAAN: Record<string, { label: string; nada: Nada }> = {
  draft: { label: "Draft", nada: "info" }, terkonfirmasi: { label: "Terkonfirmasi", nada: "ok" }, batal: { label: "Batal", nada: "crit" },
};
export const LEVEL_UMUR: Record<string, { label: string; nada: Nada }> = {
  aman: { label: "Aman", nada: "ok" }, kuning: { label: "Segera jual", nada: "warn" },
  merah: { label: "Hampir kedaluwarsa", nada: "crit" }, kedaluwarsa: { label: "Kedaluwarsa", nada: "crit" },
};

/** Jumlah stok untuk ditampilkan: karton + berat untuk berat variabel, pack untuk berat tetap. */
export function teksStok(tracking: string, qty: number, beratGram: number): string {
  const n = new Intl.NumberFormat("id-ID").format(qty);
  if (tracking === "catch_weight") return `${n} karton · ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(beratGram / 1000)} kg`;
  return `${n} pack`;
}

export const STATUS_ORDER: Record<string, { label: string; nada: Nada }> = {
  draft: { label: "Draft", nada: "info" }, menunggu_persetujuan: { label: "Menunggu persetujuan", nada: "warn" },
  disetujui: { label: "Siap di-picking", nada: "info" }, dipick: { label: "Sudah di-picking", nada: "info" },
  selesai: { label: "Selesai", nada: "ok" }, batal: { label: "Batal", nada: "crit" },
};
export const STATUS_FAKTUR: Record<string, { label: string; nada: Nada }> = {
  terbit: { label: "Terbit", nada: "info" }, lunas: { label: "Lunas", nada: "ok" }, batal: { label: "Batal", nada: "crit" }, draft: { label: "Draft", nada: "info" },
};

/** Hasil membaca daftar berat karton yang diketik atau ditempel (kg, koma atau titik desimal) menjadi gram. */
export type HasilBerat = { gram: number[]; galat: string | null };

const MAKS_GRAM = 200_000; // 200 kg per karton

export function bacaBeratKg(teks: string): HasilBerat {
  const token = teks.split(/[\s;]+/).map((t) => t.trim()).filter(Boolean);
  const gram: number[] = [];
  for (const t of token) {
    const s = t.replace(/kg$/i, "");
    if (!/^[0-9]+([.,][0-9]{1,3})?$/.test(s)) return { gram: [], galat: `"${t}" bukan angka berat yang sah. Tulis dalam kg, contoh 10,2` };
    const g = Math.round(parseFloat(s.replace(",", ".")) * 1000);
    if (g <= 0) return { gram: [], galat: "Berat karton harus lebih dari 0" };
    if (g > MAKS_GRAM) return { gram: [], galat: `Berat ${t} kg terlalu besar untuk satu karton. Periksa lagi.` };
    gram.push(g);
  }
  return { gram, galat: null };
}

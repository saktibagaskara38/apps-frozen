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

/** Berat total (kg) dibagi rata ke `jumlah` karton. Sisa gram dibagikan satu-satu ke karton pertama sehingga jumlahnya persis sama dengan total. */
export function bagiBeratTotal(teks: string, jumlah: number): HasilBerat {
  if (!Number.isInteger(jumlah) || jumlah <= 0) return { gram: [], galat: "Isi jumlah karton lebih dulu" };
  const s = teks.trim().replace(/kg$/i, "").trim();
  if (!/^[0-9]+([.,][0-9]{1,3})?$/.test(s)) return { gram: [], galat: "Berat total harus satu angka dalam kg, contoh 252,5" };
  const total = Math.round(parseFloat(s.replace(",", ".")) * 1000);
  if (total <= 0) return { gram: [], galat: "Berat total harus lebih dari 0" };
  const dasar = Math.floor(total / jumlah);
  const sisa = total - dasar * jumlah;
  if (dasar < 1) return { gram: [], galat: "Berat total terlalu kecil untuk jumlah karton ini" };
  if (dasar + (sisa > 0 ? 1 : 0) > MAKS_GRAM) return { gram: [], galat: "Rata-rata per karton terlalu besar. Periksa berat total atau jumlah karton." };
  return { gram: Array.from({ length: jumlah }, (_, i) => dasar + (i < sisa ? 1 : 0)), galat: null };
}

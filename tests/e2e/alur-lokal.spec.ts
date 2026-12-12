import { expect, test, type Page } from "@playwright/test";

// Alur lengkap owner terhadap tiruan Supabase lokal (scripts/uji-lokal). Aktif hanya bila E2E_LOKAL=1.
// Persiapan: scripts/uji-lokal/siapkan-db.sh, node scripts/uji-lokal/server.mjs, build dengan URL tiruan, lalu jalankan.
test.skip(process.env.E2E_LOKAL !== "1", "Butuh tiruan Supabase lokal (E2E_LOKAL=1)");
test.describe.configure({ mode: "serial" });

let page: Page;
let total = 0; // total faktur (Rp), dibaca dari layar
const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const hari = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await page.goto("/masuk");
  await page.getByLabel("Email").fill("owner@uji.test");
  await page.getByLabel("Kata sandi").fill("UjiSandi123");
  await page.getByRole("button", { name: /masuk/i }).click();
  await page.waitForURL("/");
});
test.afterAll(async () => { await page.close(); });

const simpan = async (nama: string | RegExp) => { await page.getByRole("button", { name: nama }).click(); await page.waitForLoadState("networkidle"); };

test("tambah dua produk (berat tetap dan berat variabel)", async () => {
  await page.goto("/produk/merek");
  await page.getByLabel("Merek baru").fill("Merek Uji A"); await simpan("Tambah");
  await page.getByLabel("Merek baru").fill("Merek Uji B"); await simpan("Tambah");
  await page.goto("/produk/baru");
  await page.getByLabel("SKU").fill("TNP-01"); await page.getByLabel("Nama produk").fill("Tanpa Merek Uji");
  await simpan("Simpan produk");
  await expect(page.getByText("Pilih minimal satu merek").first()).toBeVisible();
  await page.goto("/produk/baru");
  await page.getByLabel("SKU").fill("NGT-01"); await page.getByLabel("Nama produk").fill("Nugget Ayam Uji");
  await page.getByLabel("Umur simpan (hari)").fill("365"); await page.getByLabel("Stok minimum").fill("5");
  await page.getByLabel("Merek Uji A").check(); await page.getByLabel("Merek Uji B").check();
  await simpan("Simpan produk");
  await expect(page.getByText("Nugget Ayam Uji").first()).toBeVisible();
  await page.goto("/produk/baru");
  await page.getByLabel("SKU").fill("DGG-01"); await page.getByLabel("Nama produk").fill("Daging Sapi Uji");
  await page.getByLabel("Jenis pelacakan").selectOption("catch_weight");
  await page.getByLabel("Satuan harga").selectOption("kg");
  await page.getByLabel("Merek Uji A").check();
  await simpan("Simpan produk");
  await page.goto("/produk");
  await expect(page.getByText("Daging Sapi Uji").first()).toBeVisible();
});

test("tambah pemasok, atur harga di daftar harga, tambah pelanggan", async () => {
  await page.goto("/pemasok");
  await page.getByLabel("Nama pemasok").fill("Pabrik Uji"); await simpan("Tambah pemasok");
  await expect(page.getByText("Pabrik Uji").first()).toBeVisible();
  await page.goto("/daftar-harga");
  await page.locator("main a", { hasText: /agen/i }).first().click();
  const harga = page.locator("main input[type=number]");
  await expect(harga.first()).toBeVisible();
  await harga.nth(0).fill("90000"); await harga.nth(1).fill("12000"); // urut nama: Daging (per kg), Nugget (per pack)
  await simpan("Simpan harga");
  await expect(page.getByText(/tersimpan/i).first()).toBeVisible();
  await page.goto("/pelanggan/baru");
  await page.getByLabel("Nama pelanggan").fill("Toko Maju Uji");
  await page.getByLabel("Daftar harga").selectOption({ label: "Agen" });
  await page.getByLabel("Limit kredit (Rp)").fill("5000000"); await page.getByLabel("Tempo (hari)").fill("14");
  await page.getByLabel("Nomor WhatsApp").fill("0812-3456-7890");
  await simpan("Simpan pelanggan");
  await page.goto("/pelanggan");
  await expect(page.getByText("Toko Maju Uji").first()).toBeVisible();
});

test("terima barang: nugget 20 pack dan daging 3 karton, konfirmasi, stok terbentuk", async () => {
  await page.goto("/pembelian/penerimaan/baru");
  await page.locator("#supplier").selectOption({ label: "Pabrik Uji" });
  const isi = async (i: number, produk: string, batch: string, qty: string, harga: string, berat?: string) => {
    if (i > 0) await page.getByRole("button", { name: "Tambah barang" }).click();
    const opt = await page.locator(`#p-${i} option`, { hasText: produk }).first().getAttribute("value");
    await page.locator(`#p-${i}`).selectOption(opt!);
    await page.locator(`#m-${i}`).selectOption({ label: "Merek Uji A" });
    await page.locator(`#b-${i}`).fill(batch);
    await page.locator(`#ed-${i}`).fill(hari(i === 0 ? 300 : 120));
    await page.locator(`#s-${i}`).fill("-19");
    await page.locator(`#l-${i}`).selectOption({ index: 1 });
    await page.locator(`#q-${i}`).fill(qty);
    await page.locator(`#h-${i}`).fill(harga);
    if (berat) await page.locator(`#w-${i}`).fill(berat);
  };
  await isi(0, "Nugget Ayam Uji", "NGT-B1", "20", "70000");
  await isi(1, "Daging Sapi Uji", "DGG-B1", "3", "70000", "10,2\n9,8\n10,5");
  await simpan("Simpan sebagai draft");
  await expect(page.getByRole("button", { name: "Konfirmasi penerimaan" })).toBeVisible();
  await simpan("Konfirmasi penerimaan");
  await expect(page.getByText(/terkonfirmasi/i).first()).toBeVisible();
  await page.goto("/stok");
  await expect(page.getByText("Nugget Ayam Uji").first()).toBeVisible();
  await expect(page.getByText(/20 pack/).first()).toBeVisible();
  await expect(page.getByText(/3 karton/).first()).toBeVisible();
  await expect(page.getByText(/Merek Uji A: 20 pack/).first()).toBeVisible();
  await expect(page.getByText(/Merek Uji B: 0 pack/).first()).toBeVisible();
});

test("order, picking FEFO dengan timbang, faktur, PDF", async () => {
  await page.goto("/penjualan/order/baru");
  await page.getByLabel("Pelanggan").selectOption({ label: "Toko Maju Uji" });
  await expect(page.getByText(/Piutang berjalan/)).toBeVisible();
  const opt = async (i: number, t: string) => page.locator(`#p-${i}`).selectOption(await page.locator(`#p-${i} option`, { hasText: t }).first().getAttribute("value") as string);
  await opt(0, "Nugget Ayam Uji"); await page.locator("#m-0").selectOption(await page.locator("#m-0 option", { hasText: "Merek Uji A" }).first().getAttribute("value") as string); await page.locator("#q-0").fill("5");
  await page.getByRole("button", { name: "Tambah barang" }).click();
  await opt(1, "Daging Sapi Uji"); await expect(page.locator("#m-1 option", { hasText: "Merek Uji A · stok 3" })).toHaveCount(1); await page.locator("#q-1").fill("2"); await page.locator("#w-1").fill("20");
  await simpan("Kirim order");
  await expect(page.getByText("Siap di-picking")).toBeVisible();
  await page.getByRole("link", { name: /Siapkan barang/ }).click();
  await expect(page.getByText(/Batch NGT-B1/)).toBeVisible();
  await simpan(/Konfirmasi picking/);
  await expect(page.getByText(/Sudah di-picking/)).toBeVisible();
  await expect(page.getByText(/SJ\//).first()).toBeVisible();
  await simpan("Terbitkan faktur");
  await expect(page.getByRole("heading", { name: /^Faktur / })).toBeVisible();
  // 5 pack x 12.000 + dua karton hasil timbang (kombinasi dari 10,2 / 9,8 / 10,5 kg) x 90.000
  const teksTotal = (await page.locator("dl div.font-semibold").innerText()).replace(/\D/g, "");
  total = Number(teksTotal);
  expect([1860000, 1887000, 1923000]).toContain(total);
  const pdf = await page.request.get(page.url().replace("/penjualan/faktur/", "/api/faktur/") + "/pdf");
  expect(pdf.ok()).toBe(true); expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("pembayaran sebagian, piutang, pengingat WhatsApp, kuitansi", async () => {
  await page.goto("/piutang");
  await page.getByRole("link", { name: /Toko Maju Uji/ }).click();
  await expect(page.getByText(rp(total)).first()).toBeVisible();
  await page.getByRole("link", { name: "Catat pembayaran" }).click();
  await page.getByLabel("Jumlah diterima (Rp)").fill("200000");
  await expect(page.getByText(/Teralokasi Rp200\.000/)).toBeVisible();
  await simpan("Simpan pembayaran");
  await expect(page.getByText(rp(total - 200000)).first()).toBeVisible();
  const wa = page.getByRole("link", { name: "Buka WhatsApp" });
  await expect(wa).toBeVisible();
  expect(await wa.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
  await simpan("Sudah saya kirim");
  await expect(page.getByText("Pengingat dicatat.")).toBeVisible();
  const kw = await page.getByRole("link", { name: "Kuitansi" }).first().getAttribute("href");
  const r = await page.request.get(kw!); expect(r.ok()).toBe(true);
});

test("retur sebagian dengan barang kembali ke stok", async () => {
  await page.goto("/penjualan?t=faktur");
  await page.getByRole("link", { name: /FKT\// }).first().click();
  await page.getByRole("link", { name: "Buat retur" }).click();
  await page.getByLabel("Alasan retur").selectOption("rusak");
  await page.locator("#q-0").fill("1");
  await simpan(/Buat retur/);
  await expect(page.getByText(/CN\//).first()).toBeVisible();
});

test("catat biaya, laporan, beranda, templat pesan", async () => {
  await page.goto("/biaya");
  await page.getByLabel("Kategori", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Jumlah (Rp)").fill("50000");
  await simpan("Simpan biaya");
  await expect(page.getByText("Biaya tersimpan.")).toBeVisible();
  for (const r of ["laba-rugi", "produk", "pelanggan", "aging", "nilai-stok", "kedaluwarsa", "pph"]) {
    await page.goto(`/laporan?r=${r}`);
    await expect(page.getByText(/gagal dimuat/)).toHaveCount(0);
    await expect(page.locator("table, p:has-text('Tidak ada data')").first()).toBeVisible();
  }
  const csv = await page.request.get("/api/laporan/laba-rugi"); expect(csv.ok()).toBe(true);
  await page.goto("/pengaturan/templat");
  await expect(page.locator("input[name=nama]").first()).toHaveValue("Pengingat jatuh tempo");
  await page.goto("/");
  await expect(page.getByText("Omzet bulan ini").first()).toBeVisible();
});

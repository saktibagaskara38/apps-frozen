import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("belum masuk dialihkan ke halaman masuk dengan tujuan tersimpan", async ({ page }) => {
  await page.goto("/penjualan");
  await expect(page).toHaveURL(/\/masuk\?lanjut=%2Fpenjualan/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("jalur publik: manifest dan halaman offline terbuka tanpa masuk", async ({ request }) => {
  const m = await request.get("/manifest.webmanifest");
  expect(m.ok()).toBe(true);
  const j = await m.json();
  expect(j.display).toBe("standalone");
  expect(j.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  expect((await request.get("/offline")).ok()).toBe(true);
});

for (const scheme of ["light", "dark"] as const) {
  test(`halaman masuk: tanpa gulir ke samping dan tanpa pelanggaran axe (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/masuk");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Kata sandi")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });
}

test("masuk dengan isian kosong menampilkan pesan galat berbahasa Indonesia", async ({ page }) => {
  await page.goto("/masuk");
  await page.getByRole("button", { name: /masuk/i }).click();
  await expect(page.getByText(/wajib diisi|tidak valid/i).first()).toBeVisible();
});

for (const jalur of ["/produk", "/produk/baru", "/produk/impor", "/pelanggan", "/pemasok", "/gudang", "/daftar-harga", "/pengaturan", "/pembelian", "/pembelian/po/baru", "/pembelian/penerimaan/baru", "/stok", "/penjualan", "/penjualan/order/baru", "/piutang", "/pengaturan/templat", "/biaya", "/laporan"]) {
  test(`halaman master ${jalur} tertutup bagi yang belum masuk`, async ({ page }) => {
    await page.goto(jalur);
    await expect(page).toHaveURL(/\/masuk\?lanjut=/);
  });
}

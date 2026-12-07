import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Uji ini butuh akun uji di database yang dituju. Tanpa E2E_EMAIL dan E2E_SANDI uji dilewati,
// supaya data nyata tidak pernah dipakai dan tidak ada rahasia di repositori.
const email = process.env.E2E_EMAIL;
const sandi = process.env.E2E_SANDI;
test.skip(!email || !sandi, "Isi E2E_EMAIL dan E2E_SANDI (akun uji) untuk menjalankan uji alur masuk");

const HALAMAN = ["/", "/penjualan", "/stok", "/piutang", "/produk", "/pelanggan", "/pembelian", "/biaya", "/laporan"];

test("masuk lalu setiap halaman utama tanpa gulir ke samping dan tanpa pelanggaran axe berat", async ({ page }) => {
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Kata sandi").fill(sandi!);
  await page.getByRole("button", { name: /masuk/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"));
  for (const jalur of HALAMAN) {
    await page.goto(jalur);
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `gulir ke samping di ${jalur}`).toBe(false);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical"), jalur).toEqual([]);
    await page.screenshot({ path: `test-results/layar${jalur === "/" ? "-beranda" : jalur.replace(/\//g, "-")}.png`, fullPage: true });
  }
});

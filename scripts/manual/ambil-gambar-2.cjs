/* eslint-disable */
// Tangkapan layar yang butuh interaksi atau perangkat khusus (lanjutan ambil-gambar.cjs).
const path = require("path");
const { chromium, devices } = require("playwright");
const { Pool } = require("pg");
const OUT = path.join(__dirname, "../../docs/manual/img");
const BASE = "http://localhost:3100";
const pool = new Pool({ host: "127.0.0.1", user: "mock", password: "mock", database: "frozen" });
const one = async (sql) => (await pool.query(sql)).rows[0]?.id;
const D = { width: 1440, height: 900 };
async function masuk(browser, email, opts = {}) {
  const ctx = await browser.newContext({ viewport: D, locale: "id-ID", ...opts });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  await page.goto(BASE + "/masuk");
  await page.fill("#email", email);
  await page.fill("#sandi", "demo12345");
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"), { timeout: 60000 });
  return { ctx, page };
}
async function snap(page, nama, penuh = false) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, nama + ".png"), fullPage: penuh });
  console.log("ok", nama);
}
(async () => {
  const browser = await chromium.launch();
  const cust = await one("select id from customers where nama='Toko Berkah Jaya'");
  const poDraft = await one("select id from purchase_orders where status='draft' limit 1");
  const poDipesan = await one("select id from purchase_orders where status='dipesan' limit 1");
  let { ctx, page } = await masuk(browser, "rina@belujaya.example");
  await page.goto(`${BASE}/piutang/${cust}/bayar`, { waitUntil: "networkidle" });
  const jumlah = page.locator("input").filter({ hasNot: page.locator("[type=date]") });
  await page.getByLabel(/jumlah/i).first().fill("1500000").catch(() => {});
  await snap(page, "06-piutang-bayar");
  await page.goto(`${BASE}/pembelian`, { waitUntil: "networkidle" });
  await snap(page, "35-saran-restok");
  await page.goto(`${BASE}/pembelian/po/${poDraft}`, { waitUntil: "networkidle" });
  await snap(page, "35-po-kirim-pemasok", true);
  await page.goto(`${BASE}/pembelian/penerimaan/baru?po=${poDipesan}`, { waitUntil: "networkidle" });
  await snap(page, "35-terima-cepat", true);
  await page.goto(`${BASE}/pengaturan/pengguna`, { waitUntil: "networkidle" });
  await page.fill("#nama", "Maya Anggraini");
  await page.fill("#email", "maya@belujaya.example");
  await page.selectOption("#peran-baru", "sales");
  await snap(page, "24-tambah-pengguna-isi");
  await page.getByRole("button", { name: "Buat pengguna" }).click();
  await page.waitForTimeout(3000);
  await snap(page, "24-tambah-pengguna-sandi");
  const reset = page.getByRole("button", { name: "Atur ulang sandi" }).first();
  await reset.scrollIntoViewIfNeeded();
  await reset.click();
  await page.waitForTimeout(3000);
  await snap(page, "24-atur-ulang-sandi");
  await ctx.close();

  for (const [nama, dev, ua] of [["34-ajakan-pasang-ios", devices["iPhone 13"]], ["34-ajakan-pasang-android", devices["Pixel 7"]]]) {
    ({ ctx, page } = await masuk(browser, "rina@belujaya.example", { ...dev, locale: "id-ID" }));
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Lihat caranya/ }).click().catch(() => {});
    await snap(page, nama);
    await ctx.close();
  }
  await browser.close();
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });

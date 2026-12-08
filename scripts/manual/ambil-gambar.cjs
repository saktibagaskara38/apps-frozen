/* eslint-disable */
// Mengambil tangkapan layar manual book ke docs/manual/img (data fiktif; lihat README.md).
// Pakai: node scripts/manual/ambil-gambar.cjs [awalan-nama]   (aplikasi di :3100, mock-supabase di :54321)
const path = require("path");
const { chromium } = require("playwright");
const { Pool } = require("pg");

const OUT = path.join(__dirname, "../../docs/manual/img");
const BASE = "http://localhost:3100";
const pool = new Pool({ host: "127.0.0.1", user: "mock", password: "mock", database: "frozen" });
const one = async (sql) => (await pool.query(sql)).rows[0]?.id;
const filter = process.argv[2] || "";
const SAJA = process.env.SAJA ? process.env.SAJA.split(",") : null;

async function masuk(browser, email, vp, extra = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, locale: "id-ID", ...extra });
  const page = await ctx.newPage();
  await page.goto(BASE + "/masuk");
  await page.fill("#email", email);
  await page.fill("#sandi", "demo12345");
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/masuk"), { timeout: 60000 });
  return { ctx, page };
}

async function foto(page, rute, nama, { penuh = false, tunggu = 600, aksi } = {}) {
  if (filter && !nama.startsWith(filter)) return;
  if (SAJA && !SAJA.includes(nama)) return;
  if (rute) await page.goto(BASE + rute, { waitUntil: "networkidle" });
  if (aksi) await aksi(page);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(tunggu);
  await page.screenshot({ path: path.join(OUT, nama + ".png"), fullPage: penuh });
  console.log("ok", nama);
}

(async () => {
  const id = {
    soSelesai: await one("select id from sales_orders where status='selesai' order by created_at limit 1"),
    soPick: await one("select id from sales_orders where status='dipick' limit 1"),
    soMenunggu: await one("select id from sales_orders where status='menunggu_persetujuan' limit 1"),
    soDraft: await one("select id from sales_orders where status='draft' limit 1"),
    inv: await one("select id from invoices order by created_at limit 1"),
    inv2: await one("select id from invoices order by created_at desc limit 1"),
    po: await one("select id from purchase_orders where status='dipesan' limit 1"),
    poDraft: await one("select id from purchase_orders where status='draft' limit 1"),
    gr: await one("select id from goods_receipts where status<>'draft' or status is null order by created_at limit 1"),
    cust: await one("select id from customers where nama='Toko Berkah Jaya'"),
    prod: await one("select id from products where sku='NGT-500'"),
    prodCatch: await one("select id from products where sku='UDG-1000'"),
    pl: await one("select id from price_lists where nama='Agen'"),
  };
  const browser = await chromium.launch();
  const D = { width: 1440, height: 900 };
  const HP = { width: 390, height: 844 };

  // --- Owner, desktop ---
  let { ctx, page } = await masuk(browser, "rina@belujaya.example", D);
  await foto(page, "/", "02-beranda");
  await foto(page, "/penjualan", "03-penjualan-order");
  await foto(page, "/penjualan?tab=faktur", "03-penjualan-faktur", { aksi: async (p) => { await p.getByRole("link", { name: /faktur/i }).first().click().catch(() => {}); } });
  await foto(page, "/penjualan/order/baru", "04-order-baru");
  await foto(page, `/penjualan/order/${id.soDraft}`, "04-order-detail-draft");
  await foto(page, `/penjualan/order/${id.soMenunggu}`, "04-order-detail-menunggu");
  await foto(page, `/penjualan/order/${id.soPick}`, "04-order-detail-siap-picking");
  await foto(page, `/penjualan/order/${id.soPick}/picking`, "04-picking");
  await foto(page, `/penjualan/order/${id.soSelesai}`, "04-order-detail-selesai");
  await foto(page, `/penjualan/faktur/${id.inv}`, "05-faktur-detail");
  await foto(page, `/penjualan/faktur/${id.inv2}/retur`, "05-faktur-retur");
  await foto(page, "/piutang", "06-piutang");
  await foto(page, `/piutang/${id.cust}`, "06-piutang-pelanggan");
  await foto(page, `/piutang/${id.cust}/bayar`, "06-bayar-form");
  await foto(page, "/stok", "07-stok");
  await foto(page, `/stok/${id.prod}`, "07-stok-detail");
  await foto(page, `/stok/${id.prodCatch}`, "07-stok-detail-catch");
  await foto(page, "/pembelian", "08-pembelian-po");
  await foto(page, `/pembelian/po/${id.po}`, "08-po-detail");
  await foto(page, "/pembelian/po/baru", "08-po-baru");
  await foto(page, "/pembelian/penerimaan/baru", "08-terima-baru");
  await foto(page, `/pembelian/penerimaan/${id.gr}`, "08-terima-detail");
  await foto(page, "/produk", "09-produk");
  await foto(page, "/produk/baru", "09-produk-baru");
  await foto(page, "/produk/impor", "09-produk-impor");
  await foto(page, "/produk/kategori", "09-kategori");
  await foto(page, `/produk/${id.prod}`, "09-produk-detail");
  await foto(page, `/produk/${id.prodCatch}`, "09-produk-detail-catch");
  await foto(page, "/pelanggan", "10-pelanggan");
  await foto(page, "/pelanggan/baru", "10-pelanggan-baru");
  await foto(page, `/pelanggan/${id.cust}`, "10-pelanggan-detail");
  await foto(page, "/pelanggan/impor", "10-pelanggan-impor");
  await foto(page, "/pemasok", "11-pemasok");
  await foto(page, "/daftar-harga", "12-daftar-harga");
  await foto(page, `/daftar-harga/${id.pl}`, "12-daftar-harga-detail");
  await foto(page, "/gudang", "13-gudang");
  await foto(page, "/biaya", "14-biaya");
  await foto(page, "/laporan", "15-laporan");
  await foto(page, "/pengaturan", "16-pengaturan");
  await foto(page, "/pengaturan/pengguna", "16-pengguna");
  await foto(page, "/pengaturan/templat", "16-templat");
  await foto(page, "/ganti-sandi", "16-ganti-sandi");
  await foto(page, "/", "23-tema-gelap", { aksi: async (p) => { await p.evaluate(() => (document.documentElement.dataset.theme = "dark")); } });
  await ctx.close();

  // --- Peran lain, desktop ---
  for (const [email, nama, rute] of [
    ["dewi@belujaya.example", "21-lihat-sebagai-admin", "/"],
    ["bagas@belujaya.example", "21-lihat-sebagai-keuangan", "/"],
    ["agus@belujaya.example", "21-lihat-sebagai-gudang", "/"],
    ["dedi@belujaya.example", "21-lihat-sebagai-sales", "/"],
    ["dedi@belujaya.example", "21-lihat-sebagai-sales-penjualan", "/penjualan"],
  ]) {
    ({ ctx, page } = await masuk(browser, email, D));
    await foto(page, rute, nama);
    await ctx.close();
  }

  // --- HP (390 px, penuh halaman) ---
  const hp = { isMobile: true, hasTouch: true };
  ({ ctx, page } = await masuk(browser, "rina@belujaya.example", HP, hp));
  await foto(page, "/", "33-hp-owner-beranda", {});
  await foto(page, "/stok", "33-hp-owner-stok", {});
  await foto(page, "/lainnya", "17-lainnya", {});
  await foto(page, "/lainnya", "30-hp-lainnya", {});
  await foto(page, "/penjualan/order/baru", "30-hp-order-baru", {});
  await ctx.close();
  ({ ctx, page } = await masuk(browser, "dedi@belujaya.example", HP, hp));
  await foto(page, "/", "30-hp-sales-beranda", {});
  await foto(page, "/penjualan", "30-hp-sales-penjualan", {});
  await ctx.close();
  ({ ctx, page } = await masuk(browser, "agus@belujaya.example", HP, hp));
  await foto(page, "/", "31-hp-gudang-beranda", {});
  await foto(page, "/stok", "31-hp-gudang-stok", {});
  await ctx.close();
  ({ ctx, page } = await masuk(browser, "bagas@belujaya.example", { width: 820, height: 1100 }));
  await foto(page, "/", "32-tablet-keuangan-beranda", {});
  await foto(page, "/piutang", "32-tablet-keuangan-piutang", {});
  await ctx.close();


  // --- Tambahan: kondisi khusus ---
  ({ ctx, page } = await masuk(browser, "rina@belujaya.example", D));
  await foto(page, `/pembelian?t=terima`, "08-pembelian-terima");
  await foto(page, `/laporan?r=aging`, "15-laporan-piutang");
  await foto(page, "/stok", "07-stok-filter", { aksi: async (p) => { const s = p.locator("main select").first(); if (await s.count()) await s.selectOption({ index: 1 }).catch(() => {}); } });
  await foto(page, "/", "20-penukar-peran", { aksi: async (p) => { await p.getByLabel("Lihat sebagai").focus().catch(() => {}); } });
  await foto(page, "/", "22-kembali-owner", { aksi: async (p) => { await p.getByLabel("Lihat sebagai").selectOption("sales").catch(() => {}); await p.waitForTimeout(2500); } });
  await foto(page, "/pengaturan/pengguna", "24-pengguna-daftar", { penuh: true });
  await foto(page, "/pengaturan/pengguna", "24-tambah-pengguna-isi", { aksi: async (p) => { await p.getByLabel(/^Nama/).first().fill("Maya Anggraini").catch(() => {}); await p.getByLabel(/^Email/).first().fill("maya@belujaya.example").catch(() => {}); await p.getByLabel(/Peran/).last().selectOption("sales").catch(() => {}); } });
  await foto(page, "/penjualan/order/baru", "04-order-baru-terisi", { aksi: async (p) => { await p.locator("main select").first().selectOption({ index: 1 }); await p.locator("main select").nth(1).selectOption({ index: 1 }); await p.locator("input[inputmode=numeric],input[type=number]").first().fill("5").catch(() => {}); } });
  await ctx.close();

  // --- Halaman masuk (tanpa sesi) ---
  for (const [vp, nama, extra] of [[D, "01-masuk", {}], [HP, "01-masuk-hp", hp]]) {
    const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, ...extra });
    const p = await c.newPage();
    await foto(p, "/masuk", nama);
    await c.close();
  }
  await browser.close();
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });

// Membuat ikon PWA dari LOGO (public/logo.svg atau logo.png). Tanpa logo: ikon sementara dari inisial.
import sharp from "sharp";
import { existsSync, mkdirSync } from "node:fs";

const src = ["public/logo.svg", "public/logo.png"].find(existsSync);
const BG = "#0B6E8A";
mkdirSync("public/icons", { recursive: true });

const fallback = (s) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="100%" height="100%" fill="${BG}"/>` +
  `<text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-weight="600" font-size="${s * 0.45}" text-anchor="middle" dominant-baseline="central">D</text></svg>`);

async function make(size, out, safe = 1) {
  const inner = Math.round(size * safe);
  const base = sharp({ create: { width: size, height: size, channels: 4, background: BG } });
  const art = src ? await sharp(src).resize(inner, inner, { fit: "contain", background: BG }).toBuffer()
                  : await sharp(fallback(inner)).png().toBuffer();
  await base.composite([{ input: art, gravity: "center" }]).png().toFile(out);
}
await make(192, "public/icons/icon-192.png");
await make(512, "public/icons/icon-512.png");
await make(512, "public/icons/icon-512-maskable.png", 0.8);
await make(180, "public/apple-touch-icon.png");
console.log("Ikon dibuat dari", src ?? "ikon sementara");

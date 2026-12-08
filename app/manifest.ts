import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    start_url: "/",
    scope: "/",
    name: "Nama Usaha Distribusi",
    short_name: "Distribusi",
    lang: "id",
    display: "standalone",
    orientation: "any",
    theme_color: "#1E5A47",
    background_color: "#E9F1E8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Order baru", url: "/penjualan/order/baru" },
      { name: "Penerimaan barang", url: "/pembelian/penerimaan/baru" },
      { name: "Piutang", url: "/piutang" },
    ],
  };
}

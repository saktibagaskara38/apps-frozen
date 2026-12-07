import type { Metadata, Viewport } from "next";
import { plexMono, plexSans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nama Usaha Distribusi",
  description: "Manajemen distribusi frozen food",
  applicationName: "Nama Usaha",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Nama Usaha", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0B6E8A" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1417" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

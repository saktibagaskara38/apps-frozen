import type { Metadata, Viewport } from "next";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import { SKRIP_TEMA } from "@/components/ui/tema";
import { plexMono, plusJakarta } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Distribusi", template: "%s · Distribusi" },
  description: "Manajemen distribusi frozen food",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Distribusi", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1E5A47" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1512" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA }} />
      </head>
      <body>
        <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">Lompat ke isi</a>
        <PwaProvider>{children}</PwaProvider>
      </body>
    </html>
  );
}

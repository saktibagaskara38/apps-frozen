/// <reference lib="webworker" />
import { CacheFirst, NetworkFirst, NetworkOnly, Serwist, ExpirationPlugin, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Data Supabase: jangan pernah di-cache (data keuangan dan token).
    { matcher: ({ url }) => url.hostname.endsWith(".supabase.co"), handler: new NetworkOnly() },
    { matcher: ({ request }) => ["style", "script", "font", "image"].includes(request.destination),
      handler: new CacheFirst({ cacheName: "aset-statis", plugins: [new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 30 * 86400 })] }) },
    { matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkFirst({ cacheName: "halaman", networkTimeoutSeconds: 4 }) },
  ],
  fallbacks: { entries: [{ url: "/offline", matcher: ({ request }) => request.destination === "document" }] },
});

// Pembaruan: banner di aplikasi mengirim SKIP_WAITING saat pengguna siap.
self.addEventListener("message", (e) => { if (e.data?.type === "SKIP_WAITING") void self.skipWaiting(); });
serwist.addEventListeners();

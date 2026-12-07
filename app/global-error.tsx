"use client";

export default function GalatGlobal({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24 }}>
        <h1>Aplikasi mengalami gangguan</h1>
        <p>Data Anda aman. Muat ulang halaman ini.</p>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 16px" }}>Coba lagi</button>
      </body>
    </html>
  );
}

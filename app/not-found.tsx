import Link from "next/link";

export default function TidakAda() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-start justify-center gap-3 p-6">
      <h1 className="text-2xl font-semibold">Halaman tidak ditemukan</h1>
      <p className="text-muted">Alamat yang Anda buka tidak ada.</p>
      <Link href="/" className="inline-flex min-h-11 items-center font-medium text-accent underline">Kembali ke Beranda</Link>
    </main>
  );
}

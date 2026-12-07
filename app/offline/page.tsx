import { CobaLagi } from "./coba-lagi";

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">Tidak ada koneksi</h1>
      <p className="text-muted">Butuh koneksi untuk membuka data. Periksa jaringan, lalu coba lagi.</p>
      <CobaLagi />
    </main>
  );
}

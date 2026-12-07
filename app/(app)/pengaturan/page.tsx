import Link from "next/link";
import { notFound } from "next/navigation";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";
import { FormPengaturan } from "./form-pengaturan";

export const metadata = { title: "Pengaturan" };

export default async function HalamanPengaturan() {
  const sesi = await ambilSesi();
  if (sesi.peran !== "owner") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("*").maybeSingle();
  if (!data) return <p>Pengaturan awal belum ada.</p>;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Pengaturan</h1>
      <nav aria-label="Bagian pengaturan" className="grid gap-3 sm:grid-cols-3">
        {[
          { href: "/pengaturan/pengguna", judul: "Pengguna dan peran", teks: "Tambah akun admin, keuangan, gudang, atau sales; atur ulang sandi." },
          { href: "/pengaturan/templat", judul: "Templat pesan", teks: "Ubah isi pesan pengingat piutang WhatsApp." },
          { href: "#usaha", judul: "Data usaha", teks: "Nama, alamat, info pembayaran, PKP, dan ambang stok." },
        ].map((k) => (
          <Link key={k.href} href={k.href} className="block rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-accent">
            <span className="block font-semibold">{k.judul}</span><span className="text-sm text-muted">{k.teks}</span>
          </Link>
        ))}
      </nav>
      <div id="usaha" className="scroll-mt-20" />
      <FormPengaturan awal={data} />
    </div>
  );
}

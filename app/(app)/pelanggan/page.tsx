import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { KeadaanKosong, Lencana, Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pelanggan" };

export default async function DaftarPelanggan({ searchParams }: { searchParams: Promise<{ q?: string; s?: string; tersimpan?: string }> }) {
  const { q = "", s = "aktif", tersimpan } = await searchParams;
  const sesi = await ambilSesi();
  const admin = sesi.peran === "owner" || sesi.peran === "admin";
  const supabase = await createClient();
  let kueri = supabase.from("customers").select("id, nama, tipe, limit_kredit, tempo_hari, aktif, wa_nomor, price_lists(nama)").order("nama").limit(500);
  const t = q.replace(/[%,()]/g, " ").trim();
  if (t) kueri = kueri.ilike("nama", `%${t}%`);
  if (s === "aktif") kueri = kueri.eq("aktif", true); else if (s === "nonaktif") kueri = kueri.eq("aktif", false);
  const { data } = await kueri;
  const kelas = "min-h-11 rounded-md border border-line bg-surface px-3 text-sm";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pelanggan</h1>
        {admin && (
          <div className="flex flex-wrap gap-2">
            <Link href="/pelanggan/impor" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium"><Upload size={16} aria-hidden /> Impor CSV</Link>
            <Link href="/pelanggan/baru" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-ink"><Plus size={16} aria-hidden /> Pelanggan baru</Link>
          </div>
        )}
      </div>
      {tersimpan && <Pesan nada="ok">Pelanggan tersimpan.</Pesan>}
      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Cari nama pelanggan" aria-label="Cari pelanggan" className={`${kelas} min-w-0 flex-1 basis-48`} />
        <select name="s" defaultValue={s} aria-label="Status" className={kelas}><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option><option value="semua">Semua</option></select>
        <button className={`${kelas} font-medium`}>Terapkan</button>
      </form>
      {!data?.length ? <KeadaanKosong judul="Belum ada pelanggan" petunjuk={admin ? "Tambah pelanggan satu per satu atau impor dari berkas CSV." : "Belum ada pelanggan yang menjadi tanggung jawab Anda."} /> : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {data.map((c) => (
            <li key={c.id}>
              <Link href={`/pelanggan/${c.id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 hover:bg-bg">
                <span className="min-w-0 flex-1 basis-48"><span className="block break-words font-medium">{c.nama}</span>
                  <span className="block text-xs capitalize text-muted">{c.tipe} · {c.price_lists?.nama ?? "Tanpa daftar harga"}</span></span>
                <span className="text-sm text-muted">Tempo {c.tempo_hari} hari · limit {formatRupiah(c.limit_kredit)}</span>
                {!c.wa_nomor && <Lencana nada="info">Tanpa WhatsApp</Lencana>}
                {!c.aktif && <Lencana nada="warn">Nonaktif</Lencana>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

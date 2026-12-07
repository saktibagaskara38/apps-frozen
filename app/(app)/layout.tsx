import { redirect } from "next/navigation";
import { SpandukPwa } from "@/components/pwa/spanduk";
import { Header } from "@/components/shell/header";
import { NavigasiBawah } from "@/components/shell/navigasi-bawah";
import { Sidebar } from "@/components/shell/sidebar";
import { navLainnya, navUntuk, navUtama } from "@/lib/auth/peran";
import { ambilSesi } from "@/lib/auth/sesi";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  // Sesi dan nama usaha dibaca bersamaan, bukan berurutan.
  const [sesi, { data: usaha }] = await Promise.all([ambilSesi(), supabase.from("settings").select("nama_usaha").maybeSingle()]);
  if (sesi.harusGantiSandi) redirect("/ganti-sandi");
  const namaUsaha = usaha?.nama_usaha ?? "Nama Usaha";
  const items = navUntuk(sesi.peran);
  const bolehOrder = ["owner", "admin", "sales"].includes(sesi.peran);

  return (
    <div className="min-h-dvh sm:flex">
      <Sidebar items={items} nama={sesi.nama} peran={sesi.peran} namaUsaha={namaUsaha} />
      <div className="flex min-w-0 flex-1 flex-col">
        <SpandukPwa />
        <Header items={items} namaUsaha={namaUsaha} nama={sesi.nama} bolehOrder={bolehOrder} />
        <main id="isi" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-32 sm:px-6 sm:pb-10">
          {children}
        </main>
      </div>
      <NavigasiBawah utama={navUtama(sesi.peran)} lainnya={navLainnya(sesi.peran)} bolehOrder={bolehOrder} />
    </div>
  );
}

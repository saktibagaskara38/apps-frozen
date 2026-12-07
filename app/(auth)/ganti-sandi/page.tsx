import { Pesan } from "@/components/ui/kartu";
import { ambilSesi } from "@/lib/auth/sesi";
import { FormSandi } from "./form-sandi";

export const metadata = { title: "Ganti kata sandi" };

export default async function GantiSandi() {
  const sesi = await ambilSesi();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Ganti kata sandi</h1>
        <p className="text-muted">{sesi.email}</p>
      </div>
      {sesi.harusGantiSandi && <Pesan nada="warn">Ini kata sandi sementara dari owner. Buat kata sandi baru Anda sendiri sebelum memakai aplikasi.</Pesan>}
      <FormSandi />
    </div>
  );
}

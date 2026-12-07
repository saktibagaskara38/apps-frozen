"use client";

import { useActionState } from "react";
import { InputTeks, Isian, kelasIsian } from "@/components/ui/isian";
import { Kartu, Lencana, Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import { NAMA_PERAN, PERAN } from "@/lib/auth/peran";
import { aturUlangSandi, buatPengguna, ubahPeran, ubahStatus, type StatusPengguna } from "./aksi";

type Pengguna = { user_id: string; nama: string; email: string | null; peran: string; aktif: boolean };

function SandiSementara({ s }: { s: NonNullable<StatusPengguna["sandiSementara"]> }) {
  return (
    <Pesan nada="warn">
      Sandi sementara untuk {s.email || "pengguna"}: <code className="font-mono font-semibold select-all">{s.sandi}</code>.
      Catat sekarang; sandi ini tidak ditampilkan lagi. Pengguna wajib menggantinya saat masuk pertama.
    </Pesan>
  );
}

function BarisPengguna({ p, saya }: { p: Pengguna; saya: boolean }) {
  const [sPeran, aksiPeran] = useActionState<StatusPengguna, FormData>(ubahPeran, {});
  const [sStatus, aksiStatus] = useActionState<StatusPengguna, FormData>(ubahStatus, {});
  const [sReset, aksiReset] = useActionState<StatusPengguna, FormData>(aturUlangSandi, {});
  const galat = sPeran.error ?? sStatus.error ?? sReset.error;
  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{p.nama}</span>
        {saya && <Lencana nada="info">Anda</Lencana>}
        {p.aktif ? <Lencana nada="ok">Aktif</Lencana> : <Lencana nada="crit">Nonaktif</Lencana>}
      </div>
      <p className="text-sm text-muted">{p.email ?? "Email belum tercatat"}</p>
      <div className="flex flex-wrap items-end gap-3">
        <form action={aksiPeran} className="flex items-end gap-2">
          <input type="hidden" name="user_id" value={p.user_id} />
          <Isian id={`peran-${p.user_id}`} label="Peran">
            {(a) => (
              <select {...a} name="peran" defaultValue={p.peran} className={kelasIsian}>
                {PERAN.map((r) => <option key={r} value={r}>{NAMA_PERAN[r]}</option>)}
              </select>
            )}
          </Isian>
          <Tombol type="submit" varian="sekunder" menyimpan>Simpan peran</Tombol>
        </form>
        <form action={aksiReset}>
          <input type="hidden" name="user_id" value={p.user_id} />
          <input type="hidden" name="email" value={p.email ?? ""} />
          <Tombol type="submit" varian="sekunder" menyimpan>Atur ulang sandi</Tombol>
        </form>
        {!saya && (
          <form action={aksiStatus}>
            <input type="hidden" name="user_id" value={p.user_id} />
            <input type="hidden" name="aktif" value={p.aktif ? "0" : "1"} />
            <Tombol type="submit" varian="sekunder" menyimpan>{p.aktif ? "Nonaktifkan" : "Aktifkan"}</Tombol>
          </form>
        )}
      </div>
      {galat && <Pesan nada="crit">{galat}</Pesan>}
      {sPeran.ok && <Pesan nada="ok">Peran diubah.</Pesan>}
      {sReset.sandiSementara && <SandiSementara s={sReset.sandiSementara} />}
    </li>
  );
}

export function DaftarPengguna({ pengguna, saya }: { pengguna: Pengguna[]; saya: string }) {
  const [s, aksi] = useActionState<StatusPengguna, FormData>(buatPengguna, {});
  const e = s.errors ?? {};
  return (
    <div className="space-y-6">
      <Kartu className="p-4">
        <form action={aksi} className="space-y-4" noValidate>
          <h2 className="text-lg font-semibold">Tambah pengguna</h2>
          {s.error && <Pesan nada="crit">{s.error}</Pesan>}
          {s.sandiSementara && <SandiSementara s={s.sandiSementara} />}
          <div className="grid gap-4 sm:grid-cols-3">
            <InputTeks id="nama" name="nama" label="Nama" error={e.nama} autoComplete="off" />
            <InputTeks id="email" name="email" type="email" label="Email" error={e.email} autoComplete="off" />
            <Isian id="peran-baru" label="Peran" error={e.peran}>
              {(a) => (
                <select {...a} name="peran" defaultValue="" className={kelasIsian}>
                  <option value="" disabled>Pilih peran</option>
                  {PERAN.map((r) => <option key={r} value={r}>{NAMA_PERAN[r]}</option>)}
                </select>
              )}
            </Isian>
          </div>
          <Tombol type="submit" menyimpan>Buat pengguna</Tombol>
        </form>
      </Kartu>
      <Kartu>
        <ul className="divide-y divide-line">
          {pengguna.map((p) => <BarisPengguna key={p.user_id} p={p} saya={p.user_id === saya} />)}
        </ul>
      </Kartu>
    </div>
  );
}

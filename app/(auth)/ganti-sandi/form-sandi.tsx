"use client";

import { useActionState } from "react";
import { InputTeks } from "@/components/ui/isian";
import { Pesan } from "@/components/ui/kartu";
import { Tombol } from "@/components/ui/tombol";
import { gantiSandi, type StatusSandi } from "./aksi";

export function FormSandi() {
  const [state, aksi] = useActionState<StatusSandi, FormData>(gantiSandi, {});
  return (
    <form action={aksi} className="space-y-4" noValidate>
      {state.error && <Pesan nada="crit">{state.error}</Pesan>}
      <InputTeks id="sandi" name="sandi" type="password" label="Kata sandi baru" autoComplete="new-password" required
        hint="Minimal 10 karakter, memuat huruf dan angka." error={state.errors?.sandi} />
      <InputTeks id="ulangi" name="ulangi" type="password" label="Ulangi kata sandi baru" autoComplete="new-password" required error={state.errors?.ulangi} />
      <Tombol type="submit" menyimpan className="w-full">Simpan kata sandi</Tombol>
    </form>
  );
}

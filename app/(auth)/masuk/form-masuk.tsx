"use client";

import { useActionState } from "react";
import { Tombol } from "@/components/ui/tombol";
import { InputTeks } from "@/components/ui/isian";
import { Pesan } from "@/components/ui/kartu";
import { masuk, type StatusMasuk } from "./aksi";

export function FormMasuk({ lanjut, info }: { lanjut?: string; info?: string }) {
  const [state, aksi] = useActionState<StatusMasuk, FormData>(masuk, {});
  return (
    <form action={aksi} className="space-y-4" noValidate>
      {lanjut && <input type="hidden" name="lanjut" value={lanjut} />}
      {info && <Pesan nada="info">{info}</Pesan>}
      {state.error && <Pesan nada="crit">{state.error}</Pesan>}
      <InputTeks id="email" name="email" type="email" label="Email" autoComplete="username" inputMode="email" required defaultValue={state.email} />
      <InputTeks id="sandi" name="sandi" type="password" label="Kata sandi" autoComplete="current-password" required />
      <Tombol type="submit" menyimpan className="w-full">Masuk</Tombol>
    </form>
  );
}

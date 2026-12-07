"use client";

import { useId, useState } from "react";
import { Upload } from "lucide-react";
import { cn } from "@/lib/cn";

/** Pilih berkas dengan tombol dan nama berkas yang membungkus (input bawaan browser terpotong di layar sempit). */
export function PilihBerkas({ name, accept, capture, onPilih, onChange, kosong = "Belum ada berkas dipilih", className, ...aria }: {
  name?: string; accept?: string; capture?: "environment" | "user"; kosong?: string; className?: string;
  onPilih?: (f: File | undefined) => void; onChange?: React.ChangeEventHandler<HTMLInputElement>;
} & Pick<React.AriaAttributes, "aria-describedby" | "aria-invalid"> & { id?: string }) {
  const auto = useId();
  const id = aria.id ?? auto;
  const [nama, setNama] = useState("");
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <input id={id} name={name} type="file" accept={accept} capture={capture} aria-describedby={aria["aria-describedby"]} aria-invalid={aria["aria-invalid"]}
        className="peer sr-only"
        onChange={(e) => { setNama(e.target.files?.[0]?.name ?? ""); onChange?.(e); onPilih?.(e.target.files?.[0]); }} />
      <label htmlFor={id}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:border-accent hover:bg-hover peer-focus-visible:shadow-[0_0_0_3px_var(--ring)]">
        <Upload size={16} aria-hidden /> Pilih berkas
      </label>
      <span className="min-w-0 flex-1 basis-40 break-all text-sm text-muted">{nama || kosong}</span>
    </div>
  );
}

import { Kerangka } from "@/components/ui/kartu";

export default function Memuat() {
  return (
    <div role="status" aria-label="Memuat halaman" className="space-y-4">
      <Kerangka className="h-8 w-48" />
      <Kerangka className="h-11 w-full" />
      <Kerangka className="h-64 w-full" />
    </div>
  );
}

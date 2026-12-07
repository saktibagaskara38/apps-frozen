import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { KuitansiPdf } from "@/lib/pdf/dokumen";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: klaim } = await supabase.auth.getClaims();
  if (!klaim?.claims?.sub) return new NextResponse("Belum masuk", { status: 401 });
  const [{ data: p }, { data: usaha }, { data: alok }] = await Promise.all([
    supabase.from("payments").select("nomor, tgl, metode, jumlah, catatan, status, customers(nama)").eq("id", id).maybeSingle(),
    supabase.from("settings").select("nama_usaha, alamat, telp, npwp, is_pkp, info_pembayaran").maybeSingle(),
    supabase.from("payment_allocations").select("jumlah, invoices(nomor)").eq("payment_id", id),
  ]);
  if (!p || !usaha || p.status !== "aktif") return new NextResponse("Pembayaran tidak ditemukan", { status: 404 });
  const buf = await renderToBuffer(
    <KuitansiPdf usaha={usaha} pelanggan={{ nama: p.customers?.nama ?? "-" }} bayar={{ nomor: p.nomor, tgl: p.tgl, metode: p.metode, jumlah: Number(p.jumlah), catatan: p.catatan }}
      alokasi={(alok ?? []).map((a) => ({ nomor_faktur: a.invoices?.nomor ?? "-", jumlah: Number(a.jumlah) }))} />,
  );
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${p.nomor}.pdf"`, "Cache-Control": "private, no-store" } });
}

import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { SuratJalanPdf } from "@/lib/pdf/dokumen";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: klaim } = await supabase.auth.getClaims();
  if (!klaim?.claims?.sub) return new NextResponse("Belum masuk", { status: 401 });
  const [{ data: d }, { data: usaha }, { data: picks }] = await Promise.all([
    supabase.from("delivery_notes").select("id, nomor, tgl, customers(nama, alamat), customer_sites(nama), sales_orders(nomor)").eq("id", id).maybeSingle(),
    supabase.from("settings").select("nama_usaha, alamat, telp, npwp, is_pkp, info_pembayaran").maybeSingle(),
    supabase.from("picks").select("qty_dasar, berat_gram, created_at, batches(nomor_batch, tgl_kedaluwarsa, brands(nama), products(nama))").eq("delivery_note_id", id).eq("batal", false),
  ]);
  if (!d || !usaha) return new NextResponse("Surat jalan tidak ditemukan", { status: 404 });
  const buf = await renderToBuffer(
    <SuratJalanPdf usaha={usaha} sj={{ nomor: d.nomor, tgl: d.tgl, nomor_order: d.sales_orders?.nomor ?? null }} pelanggan={{ nama: d.customers?.nama ?? "-", alamat: d.customers?.alamat ?? null, proyek: d.customer_sites?.nama ?? null }}
      baris={(picks ?? []).map((p) => ({ nama: `${p.batches?.products?.nama ?? ""}${p.batches?.brands?.nama ? ` (${p.batches.brands.nama})` : ""}`, nomor_batch: p.batches?.nomor_batch ?? "", kedaluwarsa: p.batches?.tgl_kedaluwarsa ?? "", qty_dasar: p.qty_dasar, berat_gram: p.berat_gram }))} />,
  );
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${d.nomor}.pdf"`, "Cache-Control": "private, no-store" } });
}

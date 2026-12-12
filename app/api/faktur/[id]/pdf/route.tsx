import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { FakturPdf } from "@/lib/pdf/dokumen";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: klaim } = await supabase.auth.getClaims();
  if (!klaim?.claims?.sub) return new NextResponse("Belum masuk", { status: 401 });
  const [{ data: f }, { data: usaha }] = await Promise.all([
    supabase.from("invoices").select("*, customers(nama, alamat), customer_sites(nama), invoice_items(deskripsi, nomor_batch, qty_dasar, berat_gram, pricing_unit, harga_satuan, jumlah, created_at)").eq("id", id).maybeSingle(),
    supabase.from("settings").select("nama_usaha, alamat, telp, npwp, is_pkp, info_pembayaran, tarif_ppn_persen").maybeSingle(),
  ]);
  if (!f || !usaha) return new NextResponse("Faktur tidak ditemukan", { status: 404 });
  const buf = await renderToBuffer(
    <FakturPdf usaha={usaha} pelanggan={{ nama: f.customers?.nama ?? "-", alamat: f.customers?.alamat ?? null, proyek: f.customer_sites?.nama ?? null }}
      faktur={{ nomor: f.nomor, tgl: f.tgl, jatuh_tempo: f.jatuh_tempo, subtotal: Number(f.subtotal), dpp: Number(f.dpp), ppn: Number(f.ppn), total: Number(f.total), is_pkp: f.is_pkp, tarif_ppn: usaha.tarif_ppn_persen }}
      baris={(f.invoice_items.length === 0 ? [{ deskripsi: f.catatan ?? (f.saldo_awal ? "Saldo piutang awal" : "Jasa"), nomor_batch: null, qty_dasar: 1, berat_gram: 0, pricing_unit: "pack", harga_satuan: Number(f.total), jumlah: Number(f.total), created_at: "" }] : [...f.invoice_items]).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((b) => ({ deskripsi: b.deskripsi, nomor_batch: b.nomor_batch, qty_dasar: b.qty_dasar, berat_gram: b.berat_gram, pricing_unit: b.pricing_unit, harga_satuan: Number(b.harga_satuan), jumlah: Number(b.jumlah) }))} />,
  );
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${f.nomor}.pdf"`, "Cache-Control": "private, no-store" } });
}

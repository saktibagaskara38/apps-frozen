import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { ambilSesi } from "@/lib/auth/sesi";
import { PoPdf } from "@/lib/pdf/dokumen";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: klaim } = await supabase.auth.getClaims();
  if (!klaim?.claims?.sub) return new NextResponse("Belum masuk", { status: 401 });
  const sesi = await ambilSesi();
  if (!["owner", "admin", "keuangan"].includes(sesi.peran)) return new NextResponse("Tidak diizinkan", { status: 403 });
  const [{ data: po }, { data: usaha }] = await Promise.all([
    supabase.from("purchase_orders").select("id, nomor, tgl, tgl_perkiraan_tiba, catatan, status, suppliers(nama, kontak, telp, alamat), purchase_order_items(id, qty_pesan_dasar, brands(nama), products(nama, sku, tracking))").eq("id", id).maybeSingle(),
    supabase.from("settings").select("nama_usaha, alamat, telp, npwp, is_pkp, info_pembayaran").maybeSingle(),
  ]);
  if (!po || !usaha) return new NextResponse("PO tidak ditemukan", { status: 404 });
  if (!po.nomor || po.status === "draft") return new NextResponse("PO belum dipesan. Tekan Pesan ke pemasok lebih dulu.", { status: 409 });
  const ids = po.purchase_order_items.map((i) => i.id);
  const { data: harga } = ids.length ? await supabase.from("line_costs").select("ref_id, harga_per_unit").eq("ref_type", "po_item").in("ref_id", ids) : { data: [] };
  const peta = new Map((harga ?? []).map((h) => [h.ref_id, h.harga_per_unit]));
  const buf = await renderToBuffer(
    <PoPdf usaha={usaha} po={{ nomor: po.nomor, tgl: po.tgl, tiba: po.tgl_perkiraan_tiba, catatan: po.catatan }}
      pemasok={{ nama: po.suppliers?.nama ?? "-", kontak: po.suppliers?.kontak ?? null, telp: po.suppliers?.telp ?? null, alamat: po.suppliers?.alamat ?? null }}
      baris={po.purchase_order_items.map((i) => {
        const kw = i.products?.tracking === "catch_weight";
        // Harga CW per kg: perkiraan total tidak dihitung, jadi harga hanya ditampilkan untuk barang per pack.
        return { sku: i.products?.sku ?? "", nama: `${i.products?.nama ?? ""}${i.brands?.nama ? ` (${i.brands.nama})` : ""}`, qty: i.qty_pesan_dasar, satuan: kw ? "karton" : "pack", harga: kw ? null : (peta.get(i.id) ?? null) };
      })} />,
  );
  const nama = po.nomor.replace(/[^A-Za-z0-9._-]/g, "-");
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${nama}.pdf"`, "Cache-Control": "private, no-store" } });
}

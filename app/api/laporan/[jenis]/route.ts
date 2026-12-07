import { NextResponse } from "next/server";
import { buatCsv } from "@/lib/csv/csv";
import { hariIniDi } from "@/lib/format/tanggal-lokal";
import { adalahLaporan, bangunLaporan, rentangValid, teksCsv } from "@/lib/laporan/data";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ jenis: string }> }) {
  const { jenis } = await params;
  if (!adalahLaporan(jenis)) return new NextResponse("Laporan tidak dikenal", { status: 404 });
  const supabase = await createClient();
  const { data: klaim } = await supabase.auth.getClaims();
  const uid = klaim?.claims?.sub;
  if (!uid) return new NextResponse("Belum masuk", { status: 401 });
  const { data: profil } = await supabase.from("profiles").select("peran, aktif").eq("user_id", uid).maybeSingle();
  if (!profil?.aktif || !["owner", "admin", "keuangan"].includes(profil.peran)) return new NextResponse("Tidak punya hak", { status: 403 });
  const url = new URL(req.url);
  const { data: usaha } = await supabase.from("settings").select("timezone").maybeSingle();
  const hariIni = hariIniDi(usaha?.timezone);
  const dari = url.searchParams.get("dari"); const sampai = url.searchParams.get("sampai");
  const t = await bangunLaporan(supabase, jenis, rentangValid(dari ?? undefined) ? dari! : `${hariIni.slice(0, 8)}01`, rentangValid(sampai ?? undefined) ? sampai! : hariIni);
  const baris = t.baris.map((b) => t.kolom.map((k) => teksCsv(k, b[k.kunci])));
  if (t.total) baris.push(t.kolom.map((k) => teksCsv(k, t.total![k.kunci])));
  const csv = "﻿" + buatCsv(t.kolom.map((k) => k.label), baris);
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="laporan-${jenis}.csv"`, "Cache-Control": "private, no-store" } });
}

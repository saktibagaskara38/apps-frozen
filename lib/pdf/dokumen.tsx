import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatBerat, formatRupiah, formatTanggal } from "@/lib/format";

const gaya = StyleSheet.create({
  halaman: { padding: 36, fontSize: 10, fontFamily: "Helvetica", color: "#111" },
  judul: { fontSize: 16, fontFamily: "Helvetica-Bold" },
  kecil: { fontSize: 9, color: "#555" },
  baris: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#bbb", paddingVertical: 4 },
  kepala: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#111", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  kanan: { textAlign: "right" },
  blok: { marginTop: 14 },
});

export type Usaha = { nama_usaha: string; alamat: string; telp: string; npwp: string | null; is_pkp: boolean; info_pembayaran: string };
export type BarisFaktur = { deskripsi: string; nomor_batch: string | null; qty_dasar: number; berat_gram: number; pricing_unit: string; harga_satuan: number; jumlah: number };

export function FakturPdf({ usaha, faktur, pelanggan, baris }: {
  usaha: Usaha;
  faktur: { nomor: string; tgl: string; jatuh_tempo: string; subtotal: number; dpp: number; ppn: number; total: number; is_pkp: boolean; tarif_ppn: number };
  pelanggan: { nama: string; alamat: string | null };
  baris: BarisFaktur[];
}) {
  return (
    <Document title={`Faktur ${faktur.nomor}`}>
      <Page size="A4" style={gaya.halaman}>
        <Text style={gaya.judul}>{usaha.nama_usaha}</Text>
        <Text style={gaya.kecil}>{usaha.alamat}{usaha.telp ? ` · ${usaha.telp}` : ""}{usaha.npwp ? ` · NPWP ${usaha.npwp}` : ""}</Text>
        <View style={gaya.blok}>
          <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold" }}>{faktur.is_pkp ? "FAKTUR PENJUALAN" : "FAKTUR"} {faktur.nomor}</Text>
          <Text>Tanggal: {formatTanggal(faktur.tgl)}  ·  Jatuh tempo: {formatTanggal(faktur.jatuh_tempo)}</Text>
          <Text>Kepada: {pelanggan.nama}{pelanggan.alamat ? ` — ${pelanggan.alamat}` : ""}</Text>
        </View>
        <View style={[gaya.kepala, gaya.blok]}>
          <Text style={{ flex: 4 }}>Barang</Text><Text style={{ flex: 2 }}>Batch</Text>
          <Text style={[{ flex: 2 }, gaya.kanan]}>Jumlah</Text><Text style={[{ flex: 2 }, gaya.kanan]}>Harga</Text><Text style={[{ flex: 2 }, gaya.kanan]}>Subtotal</Text>
        </View>
        {baris.map((b, i) => (
          <View key={i} style={gaya.baris} wrap={false}>
            <Text style={{ flex: 4 }}>{b.deskripsi}</Text><Text style={{ flex: 2 }}>{b.nomor_batch ?? "-"}</Text>
            <Text style={[{ flex: 2 }, gaya.kanan]}>{b.berat_gram > 0 ? `${b.qty_dasar} krt / ${formatBerat(b.berat_gram)}` : `${b.qty_dasar}`}</Text>
            <Text style={[{ flex: 2 }, gaya.kanan]}>{formatRupiah(b.harga_satuan)}/{b.pricing_unit}</Text>
            <Text style={[{ flex: 2 }, gaya.kanan]}>{formatRupiah(b.jumlah)}</Text>
          </View>
        ))}
        <View style={[gaya.blok, { alignItems: "flex-end" }]}>
          <Text>Subtotal: {formatRupiah(faktur.subtotal)}</Text>
          {faktur.is_pkp && <Text>DPP: {formatRupiah(faktur.dpp)}</Text>}
          {faktur.is_pkp && <Text>PPN {faktur.tarif_ppn}%: {formatRupiah(faktur.ppn)}</Text>}
          <Text style={{ fontSize: 12, fontFamily: "Helvetica-Bold" }}>Total: {formatRupiah(faktur.total)}</Text>
        </View>
        {usaha.info_pembayaran ? <View style={gaya.blok}><Text style={gaya.kecil}>Pembayaran: {usaha.info_pembayaran}</Text></View> : null}
      </Page>
    </Document>
  );
}

export function SuratJalanPdf({ usaha, sj, pelanggan, baris }: {
  usaha: Usaha; sj: { nomor: string; tgl: string; nomor_order: string | null };
  pelanggan: { nama: string; alamat: string | null };
  baris: Array<{ nama: string; nomor_batch: string; kedaluwarsa: string; qty_dasar: number; berat_gram: number }>;
}) {
  return (
    <Document title={`Surat jalan ${sj.nomor}`}>
      <Page size="A4" style={gaya.halaman}>
        <Text style={gaya.judul}>{usaha.nama_usaha}</Text>
        <Text style={gaya.kecil}>{usaha.alamat}{usaha.telp ? ` · ${usaha.telp}` : ""}</Text>
        <View style={gaya.blok}>
          <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold" }}>SURAT JALAN {sj.nomor}</Text>
          <Text>Tanggal: {formatTanggal(sj.tgl)}{sj.nomor_order ? `  ·  Order ${sj.nomor_order}` : ""}</Text>
          <Text>Kepada: {pelanggan.nama}{pelanggan.alamat ? ` — ${pelanggan.alamat}` : ""}</Text>
        </View>
        <View style={[gaya.kepala, gaya.blok]}>
          <Text style={{ flex: 4 }}>Barang</Text><Text style={{ flex: 2 }}>Batch</Text><Text style={{ flex: 2 }}>Kedaluwarsa</Text><Text style={[{ flex: 2 }, gaya.kanan]}>Jumlah</Text>
        </View>
        {baris.map((b, i) => (
          <View key={i} style={gaya.baris} wrap={false}>
            <Text style={{ flex: 4 }}>{b.nama}</Text><Text style={{ flex: 2 }}>{b.nomor_batch}</Text><Text style={{ flex: 2 }}>{formatTanggal(b.kedaluwarsa)}</Text>
            <Text style={[{ flex: 2 }, gaya.kanan]}>{b.berat_gram > 0 ? `${b.qty_dasar} krt / ${formatBerat(b.berat_gram)}` : `${b.qty_dasar}`}</Text>
          </View>
        ))}
        <View style={[gaya.blok, { flexDirection: "row", justifyContent: "space-between" }]}>
          <Text>Pengirim: ____________</Text><Text>Penerima: ____________</Text>
        </View>
      </Page>
    </Document>
  );
}

export function KuitansiPdf({ usaha, bayar, pelanggan, alokasi }: {
  usaha: Usaha; bayar: { nomor: string; tgl: string; metode: string; jumlah: number; catatan: string | null };
  pelanggan: { nama: string }; alokasi: Array<{ nomor_faktur: string; jumlah: number }>;
}) {
  return (
    <Document title={`Kuitansi ${bayar.nomor}`}>
      <Page size="A5" orientation="landscape" style={gaya.halaman}>
        <Text style={gaya.judul}>{usaha.nama_usaha}</Text>
        <Text style={gaya.kecil}>{usaha.alamat}{usaha.telp ? ` · ${usaha.telp}` : ""}</Text>
        <View style={gaya.blok}>
          <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold" }}>KUITANSI {bayar.nomor}</Text>
          <Text>Tanggal: {formatTanggal(bayar.tgl)}  ·  Metode: {bayar.metode === "tunai" ? "Tunai" : "Transfer"}</Text>
          <Text>Telah diterima dari: {pelanggan.nama}</Text>
          <Text style={{ fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 6 }}>Sejumlah: {formatRupiah(bayar.jumlah)}</Text>
        </View>
        {alokasi.length > 0 && (
          <View style={gaya.blok}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>Untuk pembayaran faktur:</Text>
            {alokasi.map((a, i) => <Text key={i}>- {a.nomor_faktur}: {formatRupiah(a.jumlah)}</Text>)}
          </View>
        )}
        {bayar.catatan ? <View style={gaya.blok}><Text style={gaya.kecil}>Catatan: {bayar.catatan}</Text></View> : null}
      </Page>
    </Document>
  );
}

import { cn } from "@/lib/cn";

/** Grafik SVG murni (tanpa pustaka): ringan, bisa dirender di server, mengikuti token warna tema. */

function sumbu(data: number[], w: number, h: number, pad: number, maks: number): Array<readonly [number, number]> {
  return data.map((v, i) => [pad + ((w - 2 * pad) * i) / Math.max(data.length - 1, 1), h - pad - ((h - 2 * pad) * v) / (maks || 1)]);
}

export function Sparkline({ data, className }: { data: number[]; className?: string }) {
  if (data.length < 2) return null;
  const mn = Math.min(...data), mx = Math.max(...data);
  const titik = sumbu(data.map((v) => v - mn), 100, 32, 3, mx - mn || 1);
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden className={cn("h-8 w-24 shrink-0 text-accent", className)}>
      <polyline points={titik.map((t) => t.map((x) => x.toFixed(1)).join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

type Titik = readonly [number, number];

function mulus(p: ReadonlyArray<Titik>) {
  const awal = p[0] ?? [0, 0];
  let d = `M${awal[0].toFixed(1)},${awal[1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const b = p[i] as Titik, c = p[i + 1] as Titik, a = p[i - 1] ?? b, e = p[i + 2] ?? c;
    const k = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]];
    d += ` C${k.map((x) => x.toFixed(1)).join(",")}`;
  }
  return d;
}

export type SeriGrafik = { label: string; nilai: number; pembanding?: number };

/** Grafik area halus dengan garis pembanding putus-putus. `format` mengubah angka menjadi teks tooltip dan tabel. */
export function GrafikArea({ seri, format, judul }: { seri: SeriGrafik[]; format: (n: number) => string; judul: string }) {
  const W = 640, H = 220;
  const maks = Math.max(1, ...seri.flatMap((s) => [s.nilai, s.pembanding ?? 0])) * 1.1;
  const titik = (vals: number[]): Titik[] => vals.map((v, i) => [(W * i) / Math.max(seri.length - 1, 1), H - 1 - (v / maks) * (H - 16)]);
  const garis = titik(seri.map((s) => s.nilai));
  const ada = seri.some((s) => s.pembanding != null);
  const d = mulus(garis);
  const langkah = Math.max(1, Math.ceil(seri.length / 7));
  return (
    <figure className="px-5 pb-5">
      <figcaption className="sr-only">{judul}</figcaption>
      <div className="flex gap-3">
        <div aria-hidden className="flex h-[220px] flex-col justify-between text-right text-[11px] text-muted tabular-nums">
          <span>{format(maks)}</span><span>{format(maks / 2)}</span><span>0</span>
        </div>
        <div className="relative h-[220px] min-w-0 flex-1">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={judul} className="block h-full w-full overflow-visible">
            <defs>
              <linearGradient id="grafik-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: "var(--accent)", stopOpacity: 0.32 }} />
                <stop offset="1" style={{ stopColor: "var(--accent)", stopOpacity: 0 }} />
              </linearGradient>
            </defs>
            {[14, 107, 219].map((y) => <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
            {ada && <path d={mulus(titik(seri.map((s) => s.pembanding ?? 0)))} fill="none" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 5" opacity=".7" vectorEffect="non-scaling-stroke" />}
            <path d={`${d} L${W},${H} L0,${H} Z`} fill="url(#grafik-area)" />
            <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {garis.map((t, i) => { const s = seri[i] as SeriGrafik; return (
            <span key={s.label} title={`${s.label}: ${format(s.nilai)}${s.pembanding != null ? ` (periode lalu ${format(s.pembanding)})` : ""}`}
              style={{ left: `${(t[0] / W) * 100}%`, top: `${(t[1] / H) * 100}%` }}
              className={cn("absolute -ml-1.5 -mt-1.5 size-3 rounded-full hover:bg-accent hover:shadow-[0_0_0_4px_var(--ring)]", i === seri.length - 1 && "bg-accent shadow-[0_0_0_5px_var(--ring)]")} />
          ); })}
        </div>
      </div>
      <div aria-hidden className="ml-[calc(2.5rem)] mt-2 flex justify-between text-[11px] text-muted tabular-nums">
        {seri.map((s, i) => <span key={s.label} className={cn(i % langkah !== 0 && i !== seri.length - 1 && "invisible")}>{s.label}</span>)}
      </div>
      <table className="sr-only">
        <caption>{judul}</caption>
        <thead><tr><th>Tanggal</th><th>Nilai</th>{ada && <th>Periode sebelumnya</th>}</tr></thead>
        <tbody>{seri.map((s) => <tr key={s.label}><td>{s.label}</td><td>{format(s.nilai)}</td>{ada && <td>{format(s.pembanding ?? 0)}</td>}</tr>)}</tbody>
      </table>
    </figure>
  );
}

const WARNA_DONAT = ["var(--c0)", "var(--c1)", "var(--c2)", "var(--c3)"];
export const WARNA_LEGENDA = ["bg-c0", "bg-c1", "bg-c2", "bg-c3"];

/** Grafik donat. Semua nilai nol menampilkan lingkaran kosong. */
export function Donat({ item, tengah, sub, label }: { item: { label: string; nilai: number }[]; tengah: string; sub: string; label: string }) {
  const total = item.reduce((a, i) => a + i.nilai, 0);
  let kum = 0;
  return (
    <svg viewBox="0 0 42 42" role="img" aria-label={label} className="size-36 shrink-0">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--mute-bg)" strokeWidth="5.2" />
      {total > 0 && item.map((it, i) => {
        const pct = (it.nilai / total) * 100;
        const el = pct > 0 && (
          <circle key={it.label} cx="21" cy="21" r="15.9155" fill="none" stroke={WARNA_DONAT[i % 4]} strokeWidth="5.2"
            strokeDasharray={`${Math.max(pct - 0.9, 0.1).toFixed(2)} ${(100 - Math.max(pct - 0.9, 0.1)).toFixed(2)}`} strokeDashoffset={(25 - kum).toFixed(2)} />
        );
        kum += pct;
        return el;
      })}
      <text x="21" y="21.2" textAnchor="middle" fontSize="4.6" fontWeight="700" fill="var(--ink)">{tengah}</text>
      <text x="21" y="26.4" textAnchor="middle" fontSize="3" fill="var(--muted)">{sub}</text>
    </svg>
  );
}

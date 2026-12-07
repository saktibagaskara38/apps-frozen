/** Hanya jalur di dalam aplikasi yang boleh jadi tujuan setelah masuk */
export function tujuanAman(v: unknown): string {
  return typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/masuk") ? v : "/";
}

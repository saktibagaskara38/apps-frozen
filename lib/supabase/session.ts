import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

const PUBLIK = ["/masuk", "/offline", "/manifest.webmanifest", "/sw.js", "/icons", "/apple-touch-icon.png"];

export function jalurPublik(path: string) {
  return PUBLIK.some((p) => path === p || path.startsWith(p + "/"));
}

/** Menyegarkan sesi Supabase di setiap permintaan dan mengalihkan yang belum masuk ke /masuk. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();
  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  // getClaims memverifikasi tanda tangan JWT secara lokal (kunci publik di-cache), tanpa panggilan jaringan per klik.
  const { data } = await supabase.auth.getClaims();
  const masuk = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  if (!masuk && !jalurPublik(path)) {
    const to = request.nextUrl.clone();
    to.pathname = "/masuk";
    to.search = path === "/" ? "" : `?lanjut=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(to);
  }
  if (masuk && path === "/masuk") {
    const to = request.nextUrl.clone();
    to.pathname = "/";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

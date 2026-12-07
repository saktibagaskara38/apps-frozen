import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_TAMPILAN, HEADER_TAMPILAN, bacaTampilan } from "@/lib/auth/tampilan";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

export async function createClient() {
  const store = await cookies();
  const { url, key } = supabaseEnv();
  // Mode "lihat sebagai": database hanya menghormati header ini bila pemanggilnya owner aktif (lihat migrasi 0010).
  const tampilan = bacaTampilan(store.get(COOKIE_TAMPILAN)?.value);
  return createServerClient<Database>(url, key, {
    ...(tampilan ? { global: { headers: { [HEADER_TAMPILAN]: tampilan } } } : {}),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Dipanggil dari Server Component: penyegaran sesi ditangani proxy.ts
        }
      },
    },
  });
}

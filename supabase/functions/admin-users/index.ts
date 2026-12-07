// Edge Function: pengelolaan pengguna oleh owner. Memakai kunci service role bawaan Supabase,
// jadi kunci itu tidak pernah ada di aplikasi web atau repositori.
import { createClient } from "npm:@supabase/supabase-js@2";

const PERAN = ["owner", "admin", "keuangan", "gudang", "sales"];
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function sandiSementara(): string {
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
  const angka = "23456789";
  const semua = huruf + angka;
  const acak = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const chars = [acak(huruf), acak(angka), ...Array.from({ length: 12 }, () => acak(semua))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Metode tidak didukung" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authorization = req.headers.get("Authorization") ?? "";
  const pemanggil = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data: u } = await pemanggil.auth.getUser();
  if (!u.user) return json({ error: "Sesi tidak valid. Masuk lagi." }, 401);
  const { data: peran } = await pemanggil.rpc("auth_role");
  if (peran !== "owner") return json({ error: "Hanya owner yang boleh mengelola pengguna." }, 403);

  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Permintaan tidak valid" }, 400); }

  if (body.action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const nama = String(body.nama ?? "").trim();
    const role = String(body.peran ?? "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Email tidak valid" }, 400);
    if (nama.length < 2) return json({ error: "Nama minimal 2 karakter" }, 400);
    if (!PERAN.includes(role)) return json({ error: "Peran tidak dikenal" }, 400);
    const sandi = sandiSementara();
    const { data, error } = await admin.auth.admin.createUser({ email, password: sandi, email_confirm: true });
    if (error || !data.user) return json({ error: error?.message.includes("already") ? "Email sudah terdaftar" : "Gagal membuat pengguna" }, 400);
    const { error: e2 } = await admin.from("profiles").insert({ user_id: data.user.id, nama, email, peran: role, harus_ganti_sandi: true });
    if (e2) {
      await admin.auth.admin.deleteUser(data.user.id);
      return json({ error: "Gagal menyimpan profil pengguna" }, 500);
    }
    return json({ ok: true, user_id: data.user.id, sandi_sementara: sandi });
  }

  if (body.action === "set_active") {
    const id = String(body.user_id ?? "");
    const aktif = body.aktif === true;
    if (id === u.user.id && !aktif) return json({ error: "Anda tidak bisa menonaktifkan akun sendiri." }, 400);
    const { error } = await admin.from("profiles").update({ aktif }).eq("user_id", id);
    if (error) return json({ error: error.message.includes("minimal satu owner") ? error.message : "Gagal mengubah status pengguna" }, 400);
    await admin.auth.admin.updateUserById(id, { ban_duration: aktif ? "none" : "876000h" });
    return json({ ok: true });
  }

  if (body.action === "reset_password") {
    const id = String(body.user_id ?? "");
    const sandi = sandiSementara();
    const { error } = await admin.auth.admin.updateUserById(id, { password: sandi });
    if (error) return json({ error: "Gagal mengatur ulang kata sandi" }, 400);
    await admin.from("profiles").update({ harus_ganti_sandi: true }).eq("user_id", id);
    return json({ ok: true, sandi_sementara: sandi });
  }

  return json({ error: "Aksi tidak dikenal" }, 400);
});

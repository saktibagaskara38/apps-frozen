// Tiruan ringan Supabase (Auth + PostgREST) di atas Postgres lokal, HANYA untuk uji E2E lokal.
// Menjalankan RLS asli: tiap permintaan memakai role "authenticated" dengan klaim JWT pengguna.
// Pakai: PGDATABASE=frozen_uji node scripts/uji-lokal/server.mjs  (port 54321)
import http from "node:http";
import crypto from "node:crypto";
import pg from "pg";

const PORT = Number(process.env.PORT ?? 54321);
const SECRET = "rahasia-uji-lokal-saja";
const pool = new pg.Pool({ host: process.env.PGHOST ?? "127.0.0.1", user: process.env.PGUSER ?? "postgres", password: process.env.PGPASSWORD ?? "uji", database: process.env.PGDATABASE ?? "frozen_uji", max: 8 });

const b64 = (b) => Buffer.from(b).toString("base64url");
const sign = (p) => { const h = b64(JSON.stringify({ alg: "HS256", typ: "JWT" })), c = b64(JSON.stringify(p)); return `${h}.${c}.${crypto.createHmac("sha256", SECRET).update(`${h}.${c}`).digest("base64url")}`; };
function verify(t) {
  const [h, c, s] = (t ?? "").split(".");
  if (!s || crypto.createHmac("sha256", SECRET).update(`${h}.${c}`).digest("base64url") !== s) return null;
  const p = JSON.parse(Buffer.from(c, "base64url").toString());
  return p.exp * 1000 > Date.now() ? p : null;
}
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
const send = (res, code, body, extra = {}) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", ...extra }); res.end(body === undefined ? "" : JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { const a = []; req.on("data", (d) => a.push(d)); req.on("end", () => { const s = Buffer.concat(a).toString(); try { r(s ? JSON.parse(s) : {}); } catch { r({}); } }); });

// ---------- Auth ----------
async function userRow(where, val) {
  const { rows } = await pool.query(`select id, email, password from auth.users where ${where} = $1`, [val]);
  return rows[0];
}
function sesi(u) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", aal: "aal1", session_id: crypto.randomUUID(), iat: now, exp: now + 3600 };
  return { access_token: sign(claims), token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: sign({ sub: u.id, r: 1, exp: now + 86400 * 30 }),
    user: { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
}
async function auth(req, res, url) {
  const p = url.pathname.replace("/auth/v1", "");
  if (p === "/token") {
    const b = await readBody(req);
    if (url.searchParams.get("grant_type") === "password") {
      const u = await userRow("lower(email)", String(b.email ?? "").toLowerCase());
      if (!u || u.password !== b.password) return send(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return send(res, 200, sesi(u));
    }
    const rt = verify(b.refresh_token); const u = rt && (await userRow("id", rt.sub));
    return u ? send(res, 200, sesi(u)) : send(res, 400, { code: 400, error_code: "refresh_token_not_found", msg: "bad refresh" });
  }
  if (p === "/user") {
    const c = verify((req.headers.authorization ?? "").replace("Bearer ", ""));
    const u = c && (await userRow("id", c.sub));
    if (!u) return send(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    if (req.method === "PUT") { const b = await readBody(req); if (b.password) await pool.query("update auth.users set password = $1 where id = $2", [b.password, u.id]); }
    return send(res, 200, { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
  }
  if (p === "/logout") return send(res, 204);
  return send(res, 404, { msg: "tidak ada" });
}

// ---------- PostgREST ----------
const fkCache = new Map();
async function fks() {
  if (fkCache.size) return fkCache;
  const { rows } = await pool.query(`select c.conrelid::regclass::text t, a.attname col, c.confrelid::regclass::text rt, af.attname rcol
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute af on af.attrelid = c.confrelid and af.attnum = c.confkey[1]
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1`);
  for (const r of rows) fkCache.set(`${r.t.replace(/^public\./, "")}>${r.rt.replace(/^public\./, "")}`, r);
  return fkCache;
}
function splitTop(s) { const out = []; let d = 0, cur = ""; for (const ch of s) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && d === 0) { out.push(cur); cur = ""; } else cur += ch; } if (cur) out.push(cur); return out.map((x) => x.trim()).filter(Boolean); }
function parseSelect(s) {
  return splitTop(s || "*").map((tok) => {
    const m = tok.match(/^(?:([\w]+):)?([\w]+)(?:!(\w+))?\((.*)\)$/s);
    if (m) return { embed: true, alias: m[1] ?? m[2], table: m[2], inner: m[3] === "inner", sub: parseSelect(m[4]) };
    const c = tok.match(/^(?:(\w+):)?(\w+|\*)$/);
    return { embed: false, alias: c?.[1], col: c?.[2] ?? tok };
  });
}
function cond(col, op, val, params, ref) {
  const c = `${ref}.${q(col)}`;
  const add = (v) => { params.push(v); return `$${params.length}`; };
  if (op === "eq") return `${c}::text = ${add(val)}::text`;
  if (op === "neq") return `${c}::text <> ${add(val)}::text`;
  if (["gt", "gte", "lt", "lte"].includes(op)) return `${c} ${{ gt: ">", gte: ">=", lt: "<", lte: "<=" }[op]} ${add(val)}`;
  if (op === "in") { const arr = splitTop(val.replace(/^\(|\)$/g, "")).map((x) => x.replace(/^"|"$/g, "")); return `${c}::text = any(${add(arr)}::text[])`; }
  if (op === "ilike") return `${c}::text ilike ${add(val.replace(/\*/g, "%"))}`;
  if (op === "like") return `${c}::text like ${add(val.replace(/\*/g, "%"))}`;
  if (op === "is") return `${c} is ${val === "null" ? "null" : val === "true" ? "true" : "false"}`;
  throw new Error(`operator ${op} belum didukung`);
}
function orCond(expr, params, ref) {
  return "(" + splitTop(expr.replace(/^\(|\)$/g, "")).map((p) => { const [col, op, ...rest] = p.split("."); return cond(col, op, rest.join("."), params, ref); }).join(" or ") + ")";
}
// Bangun subkueri JSON untuk daftar pilihan terhadap sumber (tabel/CTE) beralias ref.
async function buildSelect(table, source, ref, sel, filters, params, depth = 0) {
  const map = await fks();
  const parts = [];
  const where = [];
  for (const it of sel) {
    if (!it.embed) { parts.push(it.col === "*" ? `${ref}.*` : `${ref}.${q(it.col)}${it.alias ? ` as ${q(it.alias)}` : ""}`); continue; }
    const rref = `r${depth}_${it.alias}`;
    const m2o = map.get(`${table}>${it.table}`); const o2m = map.get(`${it.table}>${table}`);
    const sub = filters.filter((f) => f.path === it.alias || f.path === it.table).map((f) => ({ ...f, path: "" }));
    const sc = [];
    let joinCond;
    if (m2o) joinCond = `${rref}.${q(m2o.rcol)} = ${ref}.${q(m2o.col)}`; else if (o2m) joinCond = `${rref}.${q(o2m.col)} = ${ref}.${q(o2m.rcol)}`; else throw new Error(`relasi ${table}->${it.table} tidak ditemukan`);
    for (const f of sub) sc.push(f.or ? orCond(f.val, params, rref) : cond(f.col, f.op, f.val, params, rref));
    const inner = await buildSelect(it.table, it.table, rref, it.sub, [], params, depth + 1);
    const whereSql = [joinCond, ...sc].join(" and ");
    if (m2o) parts.push(`(select to_jsonb(x) from (select ${inner} from ${q(it.table)} ${rref} where ${whereSql}) x) as ${q(it.alias)}`);
    else parts.push(`(select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select ${inner} from ${q(it.table)} ${rref} where ${whereSql}) x) as ${q(it.alias)}`);
    if (it.inner) where.push(`exists (select 1 from ${q(it.table)} ${rref} where ${whereSql})`);
  }
  return depth === 0 ? { cols: parts.join(", "), inner: where } : parts.join(", ");
}
function parseFilters(url) {
  const out = []; let order = [], limit, offset;
  for (const [k, v] of url.searchParams) {
    if (["select", "on_conflict", "columns"].includes(k)) continue;
    if (k === "order") { order = v.split(",").map((o) => { const [c, ...f] = o.split("."); return `${q(c)} ${f.includes("desc") ? "desc" : "asc"}${f.includes("nullsfirst") ? " nulls first" : f.includes("nullslast") ? " nulls last" : ""}`; }); continue; }
    if (k === "limit") { limit = Number(v); continue; }
    if (k === "offset") { offset = Number(v); continue; }
    if (k === "or") { out.push({ path: "", or: true, val: v }); continue; }
    const [pre, ...r] = k.split(".");
    const path = r.length ? pre : ""; const col = r.length ? r.join(".") : pre;
    const i = v.indexOf("."); out.push({ path, col, op: v.slice(0, i), val: v.slice(i + 1) });
  }
  return { filters: out, order, limit, offset };
}
function jsonSql(rowsSql) { return `select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as r from (${rowsSql}) t`; }

async function runTx(claims, fn) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    if (claims) {
      await c.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true), set_config('request.jwt.claim.role', 'authenticated', true)", [JSON.stringify(claims), claims.sub]);
      await c.query("set local role authenticated");
    } else await c.query("set local role anon");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}

async function rest(req, res, url) {
  const claims = verify((req.headers.authorization ?? "").replace("Bearer ", ""));
  const path = url.pathname.replace("/rest/v1/", "");
  const wantObj = (req.headers.accept ?? "").includes("vnd.pgrst.object");
  const prefer = req.headers.prefer ?? "";
  try {
    if (path.startsWith("rpc/")) {
      const fn = path.slice(4); const body = req.method === "POST" ? await readBody(req) : Object.fromEntries(url.searchParams);
      const out = await runTx(claims, async (c) => {
        const { rows: pr } = await c.query(`select p.proargnames, p.proargtypes::oid[] as tys, p.proretset, t.typname rt, p.prorettype = 'record'::regtype or p.proretset as multi
          from pg_proc p join pg_type t on t.oid = p.prorettype where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [fn]);
        if (!pr[0]) throw Object.assign(new Error(`função ${fn} tidak ada`), { code: "PGRST202" });
        const names = pr[0].proargnames ?? [];
        const { rows: ty } = await c.query("select oid, format_type(oid, null) f from pg_type where oid = any($1)", [pr[0].tys]);
        const tm = new Map(ty.map((t) => [Number(t.oid), t.f]));
        const params = []; const args = [];
        pr[0].tys.slice(0, names.length).forEach((oid, i) => {
          const n = names[i]; if (!(n in body)) return;
          const t = tm.get(Number(oid)); params.push(JSON.stringify(body[n]));
          const ref = `$${params.length}::jsonb`;
          let e;
          if (t === "jsonb" || t === "json") e = `${ref}::${t}`; else if (t.endsWith("[]")) e = `array(select jsonb_array_elements_text(${ref}))::${t}`; else e = `(${ref} #>> '{}')::${t}`;
          args.push(`${q(n)} := ${e}`);
        });
        const call = `${q(fn)}(${args.join(", ")})`;
        const sql = pr[0].proretset ? `select coalesce(jsonb_agg(to_jsonb(f)), '[]'::jsonb) as r from ${call} f` : `select to_jsonb(${call}) as r`;
        const r = await c.query(sql, params);
        return r.rows[0].r;
      });
      return out == null ? send(res, 200, null) : send(res, 200, out);
    }
    const table = path;
    const { filters, order, limit, offset } = parseFilters(url);
    const sel = parseSelect(url.searchParams.get("select") ?? "*");
    const out = await runTx(claims, async (c) => {
      const params = [];
      const flt = filters.filter((f) => f.path === "").map((f) => (f.or ? orCond(f.val, params, "t0") : cond(f.col, f.op, f.val, params, "t0")));
      const nested = filters.filter((f) => f.path !== "");
      let source = q(table); let pre = "";
      if (req.method === "POST") {
        const body = await readBody(req); const rows = Array.isArray(body) ? body : [body];
        const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
        const oc = url.searchParams.get("on_conflict");
        const upsert = prefer.includes("resolution=merge-duplicates");
        params.push(JSON.stringify(rows));
        pre = `with m as (insert into ${q(table)} (${keys.map(q).join(", ")}) select ${keys.map(q).join(", ")} from jsonb_populate_recordset(null::${q(table)}, $${params.length}::jsonb)` +
          (upsert && oc ? ` on conflict (${oc.split(",").map(q).join(", ")}) do update set ${keys.map((k) => `${q(k)} = excluded.${q(k)}`).join(", ")}` : "") + " returning *) ";
        source = "m";
      } else if (req.method === "PATCH") {
        const body = await readBody(req); const keys = Object.keys(body);
        params.push(JSON.stringify(body));
        const base = params.length;
        const w = flt.length ? ` where ${flt.join(" and ").replace(/t0\./g, `${q(table)}.`)}` : "";
        pre = `with m as (update ${q(table)} set ${keys.map((k) => `${q(k)} = (jsonb_populate_record(null::${q(table)}, $${base}::jsonb)).${q(k)}`).join(", ")}${w} returning *) `;
        source = "m"; flt.length = 0;
      } else if (req.method === "DELETE") {
        const w = flt.length ? ` where ${flt.join(" and ").replace(/t0\./g, `${q(table)}.`)}` : "";
        pre = `with m as (delete from ${q(table)}${w} returning *) `; source = "m"; flt.length = 0;
      }
      const built = await buildSelect(table, source, "t0", sel, nested, params);
      const wh = [...flt, ...built.inner];
      const sql = pre + jsonSql(`select ${built.cols} from ${source} t0${wh.length ? ` where ${wh.join(" and ")}` : ""}${order.length ? ` order by ${order.map((o) => `t0.${o}`).join(", ")}` : ""}${limit != null ? ` limit ${limit}` : ""}${offset ? ` offset ${offset}` : ""}`);
      const r = await c.query(sql, params);
      return r.rows[0].r;
    });
    const minimal = req.method !== "GET" && !prefer.includes("return=representation");
    if (minimal) return send(res, req.method === "POST" ? 201 : 204);
    if (wantObj) { if (out.length !== 1) return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${out.length} rows`, hint: null }); return send(res, req.method === "POST" ? 201 : 200, out[0]); }
    return send(res, req.method === "POST" ? 201 : 200, out);
  } catch (e) {
    console.error("REST galat:", req.method, url.pathname + url.search, e.message);
    const code = e.code ?? "P0001";
    return send(res, code === "42501" ? 403 : 400, { code, message: e.message, details: e.detail ?? null, hint: e.hint ?? null });
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === "OPTIONS") return send(res, 204, undefined, { "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" });
  try {
    if (url.pathname.startsWith("/auth/v1")) return await auth(req, res, url);
    if (url.pathname.startsWith("/rest/v1/")) return await rest(req, res, url);
    return send(res, 404, { msg: "tidak didukung tiruan" });
  } catch (e) { console.error(e); return send(res, 500, { msg: String(e.message) }); }
}).listen(PORT, () => console.log(`Tiruan Supabase di http://localhost:${PORT}`));

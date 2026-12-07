/* eslint-disable */
// Tiruan ringan Supabase (REST PostgREST + auth + fungsi admin-users) di atas Postgres lokal.
// HANYA untuk membuat tangkapan layar manual book dengan data fiktif. Bukan untuk produksi.
// Pakai: node mock-supabase.cjs   (butuh paket "pg"; lihat scripts/manual/README.md)
const http = require("http");
const crypto = require("crypto");
const { Pool } = require("pg");
const pool = new Pool({ host: "127.0.0.1", user: "mock", password: "mock", database: "frozen", max: 8 });
const SECRET = "demo-secret";
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const sign = (p) => { const h = b64({ alg: "HS256", typ: "JWT" }) + "." + b64(p); return h + "." + crypto.createHmac("sha256", SECRET).update(h).digest("base64url"); };
function verify(t) {
  const [h, p, s] = (t || "").split(".");
  if (!s) return null;
  if (crypto.createHmac("sha256", SECRET).update(h + "." + p).digest("base64url") !== s) return null;
  const c = JSON.parse(Buffer.from(p, "base64url").toString());
  return c.exp * 1000 > Date.now() ? c : null;
}
let FK = [];
async function init() {
  const r = await pool.query(`select c.conname, c.conrelid::regclass::text as t, a.attname as col, c.confrelid::regclass::text as rt
    from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where c.contype='f' and c.connamespace='public'::regnamespace`);
  FK = r.rows.map((x) => ({ ...x, rt: x.rt.replace(/^public\./, ""), t: x.t.replace(/^public\./, "") }));
}
const q = (s) => '"' + s.replace(/"/g, '""') + '"';
// ---- select parser ----
function parseSelect(s) {
  let i = 0;
  function list() {
    const items = [];
    while (i < s.length) {
      while (s[i] === " " || s[i] === ",") i++;
      if (s[i] === ")" || i >= s.length) break;
      let st = i;
      while (i < s.length && !",()".includes(s[i])) i++;
      let tok = s.slice(st, i).trim();
      if (s[i] === "(") {
        i++;
        const inner = list();
        i++; // )
        let alias = null, name = tok;
        if (tok.includes(":")) [alias, name] = tok.split(":");
        const parts = name.split("!");
        items.push({ rel: parts[0], hint: parts.find((p, k) => k > 0 && p !== "inner"), inner: parts.includes("inner"), alias: alias || parts[0], sub: inner });
      } else if (tok) items.push({ col: tok });
    }
    return items;
  }
  return list();
}
function relInfo(parent, rel, hint) {
  let c = FK.filter((f) => f.t === rel && f.rt === parent && (!hint || f.conname === hint || f.col === hint));
  if (c.length) return { many: true, fk: c[0].col, pcol: "id" };
  c = FK.filter((f) => f.t === parent && f.rt === rel && (!hint || f.conname === hint || f.col === hint));
  if (c.length) return { many: false, fk: "id", pcol: c[0].col };
  throw new Error(`relasi ${parent}->${rel} tidak ditemukan`);
}
let aliasN = 0;
// filters: dari param kueri; kunci "rel.kolom" untuk filter embed
function cond(alias, col, expr, params) {
  let neg = false, [op, ...rest] = [expr.slice(0, expr.indexOf(".")), expr.slice(expr.indexOf(".") + 1)];
  let val = rest.join(".");
  if (op === "not") { neg = true; const j = val.indexOf("."); op = val.slice(0, j); val = val.slice(j + 1); }
  const c = `${alias}.${q(col)}`;
  let sql;
  const P = (v) => { params.push(v); return "$" + params.length; };
  switch (op) {
    case "eq": sql = `${c} = ${P(val)}`; break;
    case "neq": sql = `${c} <> ${P(val)}`; break;
    case "gt": sql = `${c} > ${P(val)}`; break;
    case "gte": sql = `${c} >= ${P(val)}`; break;
    case "lt": sql = `${c} < ${P(val)}`; break;
    case "lte": sql = `${c} <= ${P(val)}`; break;
    case "like": sql = `${c}::text like ${P(val.replace(/\*/g, "%"))}`; break;
    case "ilike": sql = `${c}::text ilike ${P(val.replace(/\*/g, "%"))}`; break;
    case "is": sql = `${c} is ${val === "null" ? "null" : val === "true" ? "true" : "false"}`; break;
    case "in": { const vs = val.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")); sql = vs.length ? `${c} in (${vs.map(P).join(",")})` : "false"; break; }
    default: throw new Error("operator " + op);
  }
  return neg ? `not (${sql})` : sql;
}
function orCond(alias, expr, params) {
  const inner = expr.replace(/^\(|\)$/g, "");
  const parts = []; let d = 0, cur = "";
  for (const ch of inner) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && d === 0) { parts.push(cur); cur = ""; } else cur += ch; }
  parts.push(cur);
  return "(" + parts.map((p) => { const j = p.indexOf("."); return cond(alias, p.slice(0, j), p.slice(j + 1), params); }).join(" or ") + ")";
}
function buildSelect(table, items, alias, filters, params, parentLink) {
  const exprs = [];
  const own = [];
  for (const it of items) {
    if (it.col === "*") exprs.push(`to_jsonb(${alias}.*)`);
    else if (it.col) own.push(`'${it.col.replace(/'/g, "''")}', ${alias}.${q(it.col)}`);
  }
  if (own.length) exprs.push(`jsonb_build_object(${own.join(",")})`);
  const where = [];
  for (const it of items) {
    if (!it.rel) continue;
    const info = relInfo(table, it.rel, it.hint);
    const a2 = "t" + ++aliasN;
    const sub = it.sub.length === 1 && it.sub[0].col === "count";
    const subf = filters.filter((f) => f.rel === it.rel).map((f) => ({ ...f, rel: null }));
    const cw = [`${a2}.${q(info.fk)} = ${alias}.${q(info.pcol)}`];
    for (const f of subf) cw.push(cond(a2, f.col, f.expr, params));
    if (sub) exprs.push(`jsonb_build_object('${it.alias}', coalesce((select jsonb_build_array(jsonb_build_object('count', count(*))) from ${q(it.rel)} ${a2} where ${cw.join(" and ")}),'[]'::jsonb))`);
    else {
      const inner = buildSelect(it.rel, it.sub, a2, filters.filter((f) => f.rel && f.rel.startsWith(it.rel + ".")).map((f) => ({ ...f, rel: f.rel.slice(it.rel.length + 1) })), params);
      if (info.many) exprs.push(`jsonb_build_object('${it.alias}', coalesce((select jsonb_agg(${inner.expr}) from ${q(it.rel)} ${a2} where ${cw.join(" and ")}),'[]'::jsonb))`);
      else exprs.push(`jsonb_build_object('${it.alias}', (select ${inner.expr} from ${q(it.rel)} ${a2} where ${cw.join(" and ")}))`);
    }
    if (it.inner) where.push(`exists (select 1 from ${q(it.rel)} ${a2}x where ${cw.map((x) => x.replaceAll(a2 + ".", a2 + "x.")).join(" and ")})`);
  }
  return { expr: exprs.length ? exprs.join(" || ") : `to_jsonb(${alias}.*)`, where };
}
function parseFilters(sp) {
  const f = []; let order = null, limit = null, offset = null, select = "*", on_conflict = null;
  for (const [k, v] of sp) {
    if (k === "select") select = v; else if (k === "order") order = v; else if (k === "limit") limit = +v; else if (k === "offset") offset = +v; else if (k === "on_conflict") on_conflict = v;
    else if (k === "or") f.push({ or: v });
    else { const j = k.lastIndexOf("."); if (j > 0) f.push({ rel: k.slice(0, j), col: k.slice(j + 1), expr: v }); else f.push({ rel: null, col: k, expr: v }); }
  }
  return { f, order, limit, offset, select, on_conflict };
}
function whereOf(alias, f, params) {
  const w = [];
  for (const x of f) { if (x.or) w.push(orCond(alias, x.or, params)); else if (!x.rel) w.push(cond(alias, x.col, x.expr, params)); }
  return w;
}
async function withTx(claims, extraHeaders, fn) {
  const cl = await pool.connect();
  try {
    await cl.query("begin");
    await cl.query(`set local role ${claims ? "authenticated" : "anon"}`);
    if (claims) {
      await cl.query("select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true)", [claims.sub, JSON.stringify(claims)]);
      await cl.query("select set_config('request.headers',$1,true)", [JSON.stringify(extraHeaders || {})]);
    }
    const r = await fn(cl);
    await cl.query("commit");
    return r;
  } catch (e) { await cl.query("rollback").catch(() => {}); throw e; } finally { cl.release(); }
}
const rows = async (cl, sql, params) => (await cl.query(sql, params)).rows;
async function rest(req, url, body, claims) {
  const path = url.pathname.replace(/^\/rest\/v1\//, "");
  const hdr = { "x-peran-tampilan": req.headers["x-peran-tampilan"] };
  const prefer = req.headers.prefer || "";
  if (path.startsWith("rpc/")) {
    const fn = path.slice(4);
    return withTx(claims, hdr, async (cl) => {
      const meta = (await cl.query(`select p.proretset, p.proargnames, array(select format_type(t,null) from unnest(p.proargtypes) t) as tipe, format_type(p.prorettype,null) as ret
        from pg_proc p where p.proname=$1 and pronamespace='public'::regnamespace order by pronargs desc limit 1`, [fn])).rows[0];
      if (!meta) throw Object.assign(new Error("fungsi tidak ada"), { code: "PGRST202" });
      const args = body || {}; const params = []; const names = [];
      (meta.proargnames || []).forEach((n, k) => {
        if (!(n in args)) return;
        const t = meta.tipe[k]; let v = args[n];
        if (t.endsWith("[]") && Array.isArray(v)) v = "{" + v.map((x) => x === null ? "NULL" : '"' + String(x).replace(/(["\\])/g, "\\$1") + '"').join(",") + "}";
        else if (v !== null && typeof v === "object") v = JSON.stringify(v);
        params.push(v); names.push(`${q(n)} := $${params.length}::${t}`);
      });
      const call = `public.${q(fn)}(${names.join(",")})`;
      if (meta.proretset) return { status: 200, data: await rows(cl, `select to_jsonb(t) as r from ${call} t`, params).then((a) => a.map((x) => x.r)) };
      const r = await rows(cl, `select to_jsonb(${call}) as r`, params);
      return { status: meta.ret === "void" ? 204 : 200, data: r[0] ? r[0].r : null };
    });
  }
  const table = path.split("/")[0];
  const { f, order, limit, offset, select, on_conflict } = parseFilters(url.searchParams);
  const m = req.method;
  return withTx(claims, hdr, async (cl) => {
    const rep = prefer.includes("return=representation") || m === "GET";
    if (m === "GET" || m === "HEAD") {
      aliasN = 0;
      const params = [];
      const sel = buildSelect(table, parseSelect(select), "t0", f, params);
      const w = [...whereOf("t0", f, params), ...sel.where];
      let sql = `select ${sel.expr} as r from ${q(table)} t0 ${w.length ? "where " + w.join(" and ") : ""}`;
      if (order) sql += " order by " + order.split(",").map((o) => { const [c, ...mods] = o.split("."); return `t0.${q(c)} ${mods.includes("desc") ? "desc" : "asc"}${mods.includes("nullsfirst") ? " nulls first" : mods.includes("nullslast") ? " nulls last" : ""}`; }).join(",");
      let lim = limit, off = offset;
      const rg = req.headers.range;
      if (rg && /^\d+-\d+$/.test(rg)) { const [a, b] = rg.split("-").map(Number); off = a; lim = b - a + 1; }
      if (lim != null) sql += ` limit ${lim | 0}`; if (off) sql += ` offset ${off | 0}`;
      const data = (await rows(cl, sql, params)).map((x) => x.r);
      let count = null;
      if (prefer.includes("count=")) { const p2 = []; const w2 = whereOf("t0", f, p2); count = +(await rows(cl, `select count(*)::int c from ${q(table)} t0 ${w2.length ? "where " + w2.join(" and ") : ""}`, p2))[0].c; }
      return { status: 200, data, count };
    }
    if (m === "POST") {
      const list = Array.isArray(body) ? body : [body];
      const cols = [...new Set(list.flatMap((o) => Object.keys(o)))];
      const params = []; const vals = list.map((o) => "(" + cols.map((c) => { if (!(c in o)) return "default"; let v = o[c]; if (v !== null && typeof v === "object") v = JSON.stringify(v); params.push(v); return "$" + params.length; }).join(",") + ")");
      let sql = `insert into ${q(table)} (${cols.map(q).join(",")}) values ${vals.join(",")}`;
      if (prefer.includes("resolution=merge-duplicates") || prefer.includes("resolution=ignore")) {
        const oc = (on_conflict || "id").split(",").map(q).join(",");
        sql += prefer.includes("ignore") ? ` on conflict (${oc}) do nothing` : ` on conflict (${oc}) do update set ${cols.map((c) => `${q(c)}=excluded.${q(c)}`).join(",")}`;
      }
      sql += " returning to_jsonb(" + q(table) + ".*) as r";
      const data = (await rows(cl, sql, params)).map((x) => x.r);
      return { status: 201, data: rep ? data : null };
    }
    if (m === "PATCH") {
      const params = []; const sets = Object.entries(body).map(([c, v]) => { if (v !== null && typeof v === "object") v = JSON.stringify(v); params.push(v); return `${q(c)} = $${params.length}`; });
      const w = whereOf(q(table), f, params);
      const data = (await rows(cl, `update ${q(table)} set ${sets.join(",")} ${w.length ? "where " + w.join(" and ") : ""} returning to_jsonb(${q(table)}.*) as r`, params)).map((x) => x.r);
      return { status: rep ? 200 : 204, data: rep ? data : null };
    }
    if (m === "DELETE") {
      const params = []; const w = whereOf(q(table), f, params);
      const data = (await rows(cl, `delete from ${q(table)} ${w.length ? "where " + w.join(" and ") : ""} returning to_jsonb(${q(table)}.*) as r`, params)).map((x) => x.r);
      return { status: rep ? 200 : 204, data: rep ? data : null };
    }
    throw new Error("metode");
  });
}
const userObj = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
const tokenFor = (u) => sign({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 * 12, iat: Math.floor(Date.now() / 1000), session_id: crypto.randomUUID() });
function session(u) { const t = tokenFor(u); return { access_token: t, token_type: "bearer", expires_in: 43200, expires_at: Math.floor(Date.now() / 1000) + 43200, refresh_token: "r." + u.id, user: userObj(u) }; }
const sandiTemp = () => "Tmp" + crypto.randomBytes(6).toString("base64url").replace(/[-_]/g, "x") + "7";
async function admin(req, body, claims) {
  const peran = (await pool.query("select peran from profiles where user_id=$1", [claims.sub])).rows[0]?.peran;
  if (peran !== "owner") return [403, { error: "Hanya owner yang boleh mengelola pengguna." }];
  if (body.action === "create") {
    const id = crypto.randomUUID();
    await pool.query("insert into auth.users(id,email) values ($1,$2)", [id, body.email]);
    await pool.query("insert into profiles(user_id,nama,email,peran,harus_ganti_sandi) values ($1,$2,$3,$4,true)", [id, body.nama, body.email, body.peran]);
    return [200, { ok: true, user_id: id, sandi_sementara: sandiTemp() }];
  }
  if (body.action === "set_active") { await pool.query("update profiles set aktif=$2 where user_id=$1", [body.user_id, body.aktif === true]); return [200, { ok: true }]; }
  if (body.action === "reset_password") { await pool.query("update profiles set harus_ganti_sandi=true where user_id=$1", [body.user_id]); return [200, { ok: true, sandi_sementara: sandiTemp() }]; }
  return [400, { error: "Aksi tidak dikenal" }];
}
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const chunks = []; for await (const c of req) chunks.push(c);
  let body = null; const raw = Buffer.concat(chunks).toString();
  if (raw) { try { body = JSON.parse(raw); } catch { body = null; } }
  const send = (st, d, extra = {}) => { res.writeHead(st, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", ...extra }); res.end(d === undefined || d === null || st === 204 ? "" : JSON.stringify(d)); };
  const tok = (req.headers.authorization || "").replace(/^Bearer /, "");
  const claims = verify(tok);
  try {
    if (req.method === "OPTIONS") return send(204);
    const p = url.pathname;
    if (p === "/auth/v1/token") {
      if (url.searchParams.get("grant_type") === "password") {
        const u = (await pool.query("select id,email from auth.users where lower(email)=lower($1)", [body.email])).rows[0];
        if (!u || !body.password) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
        return send(200, session(u));
      }
      const id = String(body.refresh_token || "").replace(/^r\./, "");
      const u = (await pool.query("select id,email from auth.users where id=$1", [id])).rows[0];
      return u ? send(200, session(u)) : send(400, { error: "invalid_grant" });
    }
    if (p === "/auth/v1/user") {
      if (!claims) return send(401, { code: 401, msg: "invalid JWT" });
      const u = (await pool.query("select id,email from auth.users where id=$1", [claims.sub])).rows[0];
      return send(200, userObj(u));
    }
    if (p === "/auth/v1/logout") return send(204);
    if (p === "/auth/v1/.well-known/jwks.json") return send(200, { keys: [] });
    if (p.startsWith("/functions/v1/admin-users")) { if (!claims) return send(401, { error: "Sesi tidak valid" }); const [s, d] = await admin(req, body, claims); return send(s, d); }
    if (p.startsWith("/storage/")) return send(404, { error: "Not found" });
    if (p.startsWith("/rest/v1/")) {
      const r = await rest(req, url, body, claims);
      const single = (req.headers.accept || "").includes("vnd.pgrst.object");
      let data = r.data;
      if (single && Array.isArray(data)) {
        if (data.length !== 1) return send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${data.length} rows`, hint: null });
        data = data[0];
      }
      const extra = {}; if (r.count != null) extra["Content-Range"] = `0-${Math.max(0, (r.data || []).length - 1)}/${r.count}`;
      return send(r.status, data, extra);
    }
    send(404, { error: "no route " + p });
  } catch (e) {
    const st = e.code === "23505" ? 409 : e.code === "42501" ? 403 : e.code === "PGRST202" ? 404 : 400;
    console.error("ERR", req.method, req.url, e.message);
    send(st, { code: e.code || "400", message: e.message, details: e.detail || null, hint: e.hint || null });
  }
}).listen(54321, async () => { await init(); console.log("mock siap :54321"); });

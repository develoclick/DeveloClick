/**
 * Emulador local de Supabase para probar la aplicación completa sin Docker.
 *
 * NO es Supabase. Implementa solo el subconjunto de Auth y de la API REST que
 * usa este proyecto, sobre un Postgres embebido con las migraciones y las
 * políticas RLS reales. Sirve para desarrollo y pruebas; antes de abrir la
 * plataforma hay que repetir las pruebas contra un proyecto de Supabase.
 */
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { crearBase } from "../db/ayuda.ts";
import { ANON, PUERTO_EMULADOR, SERVICIO } from "./entorno.mts";

const db = await crearBase();
await db.exec("set timezone = 'UTC'");

const SECRETO = randomBytes(32);
const claves = new Map<string, string>();
const refrescos = new Map<string, string>();
const enlaces = new Map<string, { id: string; tipo: string }>();
/** Códigos de Google pendientes de canje, con el reto PKCE que debe cumplir quien los canjee. */
const codigos = new Map<string, { id: string; reto: string }>();
const correos: { para: string; tipo: string; token_hash: string; redirect_to: string | null }[] = [];

class Fallo extends Error {
  estado: number;
  cuerpo: object;
  constructor(estado: number, cuerpo: object) { super(JSON.stringify(cuerpo)); this.estado = estado; this.cuerpo = cuerpo; }
}
const b64 = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url");
const firmar = (s: string) => createHmac("sha256", SECRETO).update(s).digest("base64url");
const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Fallo(400, { code: "PGRST100", message: `identificador inválido: ${s}` });
  return `"${s}"`;
};

async function usuarioDe(id: string) {
  const u = (await db.query<{ id: string; email: string; email_confirmed_at: string | null }>("select id, email, email_confirmed_at from auth.users where id = $1", [id])).rows[0];
  return u && { ...u, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() };
}
async function sesion(id: string) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const base = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", aud: "authenticated", exp, session_id: randomUUID() })}`;
  const refresco = randomUUID();
  refrescos.set(refresco, id);
  return { access_token: `${base}.${firmar(base)}`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: refresco, user: await usuarioDe(id) };
}
function identidad(req: IncomingMessage): { rol: string; id: string } {
  const t = (req.headers.authorization ?? "").replace(/^Bearer /, "") || String(req.headers.apikey ?? "");
  if (t === SERVICIO) return { rol: "service_role", id: "" };
  if (t === ANON) return { rol: "anon", id: "" };
  const [c, p, f] = t.split(".");
  if (!f || firmar(`${c}.${p}`) !== f) throw new Fallo(401, { code: "PGRST301", message: "JWT inválido", error_code: "bad_jwt", msg: "JWT inválido" });
  const d = JSON.parse(Buffer.from(p, "base64url").toString());
  if (d.exp * 1000 < Date.now()) throw new Fallo(401, { code: "PGRST303", message: "JWT expired", error_code: "bad_jwt", msg: "JWT expired" });
  return { rol: "authenticated", id: d.sub };
}
const errorAuth = (estado: number, code: string) => new Fallo(estado, { code: estado, error_code: code, msg: code });

function mandar(id: string, para: string, tipo: string, destino: string | null) {
  const token = randomBytes(20).toString("hex");
  enlaces.set(token, { id, tipo });
  correos.push({ para, tipo, token_hash: token, redirect_to: destino });
}

async function auth(req: IncomingMessage, url: URL, d: Record<string, string>) {
  const ruta = url.pathname.slice("/auth/v1/".length);
  const porCorreo = async () => (await db.query<{ id: string; email_confirmed_at: string | null }>("select id, email_confirmed_at from auth.users where email = $1", [d.email])).rows[0];
  if (ruta === "signup") {
    if (await porCorreo()) return { id: randomUUID(), email: d.email, identities: [] };
    const { rows } = await db.query<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ($1, null) returning id", [d.email]);
    claves.set(rows[0].id, d.password);
    mandar(rows[0].id, d.email, "signup", url.searchParams.get("redirect_to"));
    return usuarioDe(rows[0].id);
  }
  if (ruta === "token" && url.searchParams.get("grant_type") === "password") {
    const u = await porCorreo();
    if (!u || claves.get(u.id) !== d.password) throw errorAuth(400, "invalid_credentials");
    if (!u.email_confirmed_at) throw errorAuth(400, "email_not_confirmed");
    return sesion(u.id);
  }
  if (ruta === "token" && url.searchParams.get("grant_type") === "refresh_token") {
    const id = refrescos.get(d.refresh_token);
    if (!id) throw errorAuth(400, "refresh_token_not_found");
    return sesion(id);
  }
  if (ruta === "settings") return { external: { google: true, email: true } };
  if (ruta === "token" && url.searchParams.get("grant_type") === "pkce") {
    const c = codigos.get(d.auth_code);
    codigos.delete(d.auth_code);
    if (!c || createHash("sha256").update(d.code_verifier ?? "").digest("base64url") !== c.reto) throw errorAuth(400, "bad_code_verifier");
    return sesion(c.id);
  }
  if (ruta === "verify") {
    const e = enlaces.get(d.token_hash);
    if (!e || e.tipo !== d.type) throw errorAuth(403, "otp_expired");
    enlaces.delete(d.token_hash);
    await db.query("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1", [e.id]);
    return sesion(e.id);
  }
  if (ruta === "recover") {
    const u = await porCorreo();
    if (u) mandar(u.id, d.email, "recovery", url.searchParams.get("redirect_to"));
    return {};
  }
  if (ruta === "logout") return {};
  if (ruta === "user") {
    const { id } = identidad(req);
    const u = id && (await usuarioDe(id));
    if (!u) throw errorAuth(403, "user_not_found");
    if (req.method === "PUT" && d.password) claves.set(id, d.password);
    return u;
  }
  throw new Fallo(404, { message: `Auth no emulado: ${ruta}` });
}

type Consulta = { condiciones: string[]; params: unknown[] };
const OPERADORES: Record<string, string> = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", ilike: "ilike", like: "like", imatch: "~*" };

function condicion(col: string, expr: string, c: Consulta): string {
  const m = /^([a-z]+)\.([\s\S]*)$/.exec(expr);
  const op = m?.[1] ?? "";
  let valor = m?.[2] ?? "";
  if (op === "not") return `not (${condicion(col, valor, c)})`;
  if (op === "is") {
    if (!["null", "true", "false"].includes(valor)) throw new Fallo(400, { code: "PGRST100", message: expr });
    return `${ident(col)} is ${valor}`;
  }
  if (op === "in") {
    const lista = valor.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, ""));
    c.params.push(lista);
    return `${ident(col)}::text = any($${c.params.length})`;
  }
  if (!OPERADORES[op]) throw new Fallo(400, { code: "PGRST100", message: `operador no emulado: ${expr}` });
  if (/like/.test(op)) valor = valor.replaceAll("*", "%");
  c.params.push(valor);
  return /like|match/.test(op) ? `${ident(col)}::text ${OPERADORES[op]} $${c.params.length}` : `${ident(col)} ${OPERADORES[op]} $${c.params.length}`;
}
function filtros(url: URL, c: Consulta) {
  for (const [k, v] of url.searchParams) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
    if (k === "or") {
      const partes = v.slice(1, -1).match(/(?:[^,"]|"[^"]*")+/g) ?? [];
      c.condiciones.push(`(${partes.map((p) => {
        const m = /^([a-z_]+)\.([a-z]+)\."?([\s\S]*?)"?$/.exec(p);
        if (!m) throw new Fallo(400, { code: "PGRST100", message: p });
        return condicion(m[1], `${m[2]}.${m[3]}`, c);
      }).join(" or ")})`);
    } else c.condiciones.push(condicion(k, v, c));
  }
  return c.condiciones.length ? ` where ${c.condiciones.join(" and ")}` : "";
}
const columnas = (s: string | null) => (!s || s === "*" ? "*" : s.split(",").map((x) => ident(x.trim())).join(", "));

type Salida = { cuerpo: string | null; estado?: number; rango?: string };

async function rest(req: IncomingMessage, url: URL, d: unknown): Promise<Salida> {
  const { rol, id } = identidad(req);
  const ruta = url.pathname.slice("/rest/v1/".length);
  const prefer = String(req.headers.prefer ?? "");
  const unico = String(req.headers.accept ?? "").includes("vnd.pgrst.object");
  return db.transaction(async (tx) => {
    // Los tipos de la función se leen antes de bajar de rol, como hace PostgREST al arrancar.
    let fn: { nombres: string[]; tipos: string[]; conjunto: boolean; retorno: string } | undefined;
    if (ruta.startsWith("rpc/")) {
      fn = (await tx.query<typeof fn & object>(
        `select coalesce(p.proargnames, '{}') nombres, array(select format_type(t, null) from unnest(p.proargtypes) t) tipos, p.proretset conjunto, p.prorettype::regtype::text retorno
         from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [ruta.slice(4)])).rows[0];
      if (!fn) throw new Fallo(404, { code: "PGRST202", message: `función no encontrada: ${ruta}` });
    }
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [id]);
    await tx.exec(`set local role ${rol}`);

    if (fn) {
      const params: unknown[] = [];
      const args = Object.entries((d ?? {}) as Record<string, unknown>).map(([k, v]) => {
        const i = fn.nombres.indexOf(k);
        if (i < 0) throw new Fallo(404, { code: "PGRST202", message: `argumento desconocido: ${k}` });
        params.push(v === null ? null : typeof v === "object" ? JSON.stringify(v) : String(v));
        return `${ident(k)} => $${params.length}::text::${fn.tipos[i]}`;
      });
      const llamada = `public.${ident(ruta.slice(4))}(${args.join(", ")})`;
      const sql = fn.conjunto ? `select coalesce(json_agg(t), '[]')::text r from ${llamada} t` : `select to_json(${llamada})::text r`;
      const r = (await tx.query<{ r: string | null }>(sql, params)).rows[0]?.r;
      return fn.retorno === "void" ? { cuerpo: null, estado: 204 } : { cuerpo: r ?? "null" };
    }

    const tabla = `public.${ident(ruta)}`;
    const c: Consulta = { condiciones: [], params: [] };
    let sql: string, rango: string | undefined;
    if (req.method === "GET" || req.method === "HEAD") {
      const donde = filtros(url, c);
      const orden = url.searchParams.get("order")?.split(",").map((o) => {
        const [col, dir] = o.split(".");
        return `${ident(col)} ${dir === "desc" ? "desc" : "asc"}`;
      }).join(", ");
      const limite = Math.min(Number(url.searchParams.get("limit") ?? 1000), 1000);
      const desde = Number(url.searchParams.get("offset") ?? 0);
      if (prefer.includes("count=exact")) {
        const total = Number((await tx.query<{ n: number }>(`select count(*) n from ${tabla}${donde}`, c.params)).rows[0].n);
        if (desde > 0 && desde >= total) throw new Fallo(416, { code: "PGRST103", message: "Requested range not satisfiable" });
        rango = `${desde}-${Math.max(desde, Math.min(desde + limite, total) - 1)}/${total}`;
      }
      sql = `select ${columnas(url.searchParams.get("select"))} from ${tabla}${donde}${orden ? ` order by ${orden}` : ""} limit ${limite} offset ${desde}`;
      const r = (await tx.query<{ r: string }>(`select coalesce(json_agg(t), '[]')::text r from (${sql}) t`, c.params)).rows[0].r;
      return { cuerpo: r, rango };
    }
    if (req.method === "POST") {
      const filas = (Array.isArray(d) ? d : [d]) as Record<string, unknown>[];
      const cols = [...new Set(filas.flatMap(Object.keys))];
      const lista = cols.map(ident).join(", ");
      c.params.push(JSON.stringify(filas));
      sql = `insert into ${tabla} (${lista}) select ${lista} from json_populate_recordset(null::${tabla}, $1::text::json)`;
    } else if (req.method === "PATCH") {
      c.params.push(JSON.stringify(d));
      const cols = Object.keys(d as object).map(ident);
      const valores = `(select x from json_populate_record(null::${tabla}, $1::text::json) x)`;
      const sets = cols.map((k) => `${k} = (${valores}).${k}`).join(", ");
      sql = `update ${tabla} set ${sets}${filtros(url, c)}`;
    } else sql = `delete from ${tabla}${filtros(url, c)}`;

    if (!prefer.includes("return=representation")) {
      await tx.query(sql, c.params);
      return { cuerpo: null, estado: req.method === "POST" ? 201 : 204 };
    }
    const r = (await tx.query<{ r: string }>(`with t as (${sql} returning ${columnas(url.searchParams.get("select"))}) select coalesce(json_agg(t), '[]')::text r from t`, c.params)).rows[0].r;
    return { cuerpo: r, estado: req.method === "POST" ? 201 : 200 };
  }).then((s) => {
    if (!unico || s.cuerpo === null) return s;
    const filas = JSON.parse(s.cuerpo) as unknown[];
    if (filas.length !== 1) throw new Fallo(406, { code: "PGRST116", message: "se esperaba una fila", details: `The result contains ${filas.length} rows` });
    return { ...s, cuerpo: JSON.stringify(filas[0]) };
  });
}

createServer(async (req, res) => {
  const url = new URL(req.url!, `http://127.0.0.1:${PUERTO_EMULADOR}`);
  const responder = (estado: number, cuerpo: string | null, extra = {}) => res.writeHead(estado, { "Content-Type": "application/json", ...extra }).end(cuerpo);
  try {
    let crudo = "";
    for await (const t of req) crudo += t;
    const datos = crudo ? JSON.parse(crudo) : {};
    if (url.pathname === "/") return responder(200, '{"emulador":true}');
    // Ayudas de prueba, inexistentes en Supabase.
    if (url.pathname === "/_correos") return responder(200, JSON.stringify(correos));
    if (url.pathname === "/_sql") return responder(200, JSON.stringify((await db.query(datos.sql, datos.params ?? [])).rows));
    // Hace de Google: una página con la cuenta a elegir y otra opción para cancelar.
    if (url.pathname === "/auth/v1/authorize") {
      const q = url.searchParams, volver = new URL(q.get("redirect_to")!), correo = q.get("cuenta");
      if (q.get("provider") !== "google" || q.get("code_challenge_method") !== "s256") throw new Fallo(400, { message: "se esperaba Google con PKCE" });
      if (correo === null) return res.writeHead(200, { "Content-Type": "text/html" }).end(`<form>${[...q].map(([k, v]) => `<input type="hidden" name="${k}" value="${v.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">`).join("")}<label>Cuenta <input name="cuenta"></label><button>Seguir</button></form>`);
      if (correo) {
        // Como Supabase: el mismo correo es la misma cuenta, y la contraseña de una cuenta sin confirmar se descarta.
        const previa = (await db.query<{ id: string; email_confirmed_at: string | null }>("select id, email_confirmed_at from auth.users where email = $1", [correo])).rows[0];
        if (previa && !previa.email_confirmed_at) { claves.delete(previa.id); await db.query("update auth.users set email_confirmed_at = now() where id = $1", [previa.id]); }
        const id = previa?.id ?? (await db.query<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [correo])).rows[0].id;
        const code = randomUUID();
        codigos.set(code, { id, reto: q.get("code_challenge")! });
        volver.searchParams.set("code", code);
      } else volver.searchParams.set("error", "access_denied");
      return res.writeHead(302, { Location: volver.href }).end();
    }
    if (url.pathname.startsWith("/auth/v1/")) return responder(200, JSON.stringify(await auth(req, url, datos)));
    const s = await rest(req, url, datos);
    responder(s.estado ?? 200, s.cuerpo, s.rango ? { "Content-Range": s.rango } : {});
  } catch (e) {
    if (e instanceof Fallo) return responder(e.estado, JSON.stringify(e.cuerpo));
    const pg = e as { code?: string; message: string; detail?: string; hint?: string };
    if (!pg.code) console.error(e);
    responder(pg.code === "42501" ? 403 : pg.code ? 400 : 500, JSON.stringify({ code: pg.code ?? "XX000", message: pg.message, details: pg.detail ?? null, hint: pg.hint ?? null }));
  }
}).listen(PUERTO_EMULADOR, "127.0.0.1", () => console.log(`Emulador en http://127.0.0.1:${PUERTO_EMULADOR}`));

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

/**
 * Postgres real en memoria con las migraciones del proyecto.
 *
 * Solo se simula lo que Supabase aporta fuera de nuestras migraciones: el
 * esquema auth, los tres roles y sus privilegios por defecto (amplios, igual
 * que en un proyecto real, para comprobar que las migraciones los cierran).
 */
const BASE_SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    email_confirmed_at timestamptz default now()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
`;

export async function crearBase() {
  const db = new PGlite();
  await db.exec(BASE_SUPABASE);
  const dir = join(process.cwd(), "supabase", "migrations");
  for (const archivo of readdirSync(dir).sort()) {
    await db.exec(readFileSync(join(dir, archivo), "utf8"));
  }
  return db;
}

export type Fila = Record<string, unknown>;

export async function crearUsuario(db: PGlite, email: string, confirmado = true) {
  const r = await db.query<{ id: string }>(
    "insert into auth.users (email, email_confirmed_at) values ($1, $2) returning id",
    [email, confirmado ? new Date() : null],
  );
  return r.rows[0].id;
}

/** Ejecuta una consulta con el rol y la identidad que tendría en la API. */
export async function como(
  db: PGlite,
  usuario: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<Fila[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [usuario ?? ""]);
    await tx.exec(`set local role ${usuario ? "authenticated" : "anon"}`);
    return (await tx.query<Fila>(sql, params)).rows;
  });
}

export async function crearEmpresa(db: PGlite, usuario: string, nombre: string) {
  const r = await como(db, usuario, "select public.create_organization($1, 'PE', 'PEN') id", [nombre]);
  return r[0].id as string;
}

export async function sumarMiembro(db: PGlite, org: string, usuario: string, rol: string) {
  await db.query(
    `insert into public.memberships (org_id, user_id, role, email)
     select $1, id, $3::public.org_role, email from auth.users where id = $2`,
    [org, usuario, rol],
  );
}

export async function crearProducto(db: PGlite, usuario: string, org: string, item: object) {
  await como(db, usuario, "select public.create_products($1, $2::jsonb)", [org, JSON.stringify([item])]);
  const r = await db.query<{ id: string }>(
    "select id from public.products where org_id = $1 order by created_at desc, id limit 1",
    [org],
  );
  return r.rows[0].id;
}

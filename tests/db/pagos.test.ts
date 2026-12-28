import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, beto: string, org: string;
/** Como la clave de servicio: sin usuario y con el rol que usa el servidor. */
const servidor = (sql: string, p: unknown[] = []) => db.transaction(async (tx) => { await tx.exec("set local role service_role"); return (await tx.query<Record<string, unknown>>(sql, p)).rows; });
const iniciar = (u: string, o: string, plan: string) => como(db, u, "select public.start_checkout($1, $2) c", [o, plan]).then((r) => r[0].c as { id: string; amount: number; init_point: string | null });
const cobrar = (ref: string, pago: string, importe = 109, cuando = "now()") => servidor(`select public.apply_subscription_payment($1, $2, $3, 'PEN', ${cuando}) r`, [ref, pago, importe]).then((r) => r[0].r);
const sub = async (ref: string) => (await db.query<{ status: string; dias: number }>("select status, extract(epoch from current_period_end - now())::float / 86400 dias from public.subscriptions where provider_ref = $1", [ref])).rows[0];

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, beto] = await Promise.all(["ana@a.test", "eva@a.test", "beto@b.test"].map((c) => crearUsuario(db, c)));
  org = await crearEmpresa(db, ana, "Empresa A");
  await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
});

it("solo quien administra contrata, y nadie puede activarse por su cuenta", async () => {
  await expect(iniciar(eva, org, "business")).rejects.toThrow("sin_permiso");
  await expect(iniciar(beto, org, "business")).rejects.toThrow("sin_permiso");
  await expect(iniciar(ana, org, "no-existe")).rejects.toThrow("no_encontrado");
  for (const f of ["public.apply_subscription_payment('x','y',1,'PEN',now())", "public.sync_subscription('x','authorized')", "public.attach_checkout(gen_random_uuid(),'x','y')"]) {
    await expect(como(db, ana, `select ${f}`)).rejects.toThrow(/permission denied/);
  }
  await expect(como(db, ana, "update public.checkouts set status = 'authorized'")).rejects.toThrow(/permission denied/);
  await expect(como(db, ana, "insert into public.subscription_payments default values")).rejects.toThrow(/permission denied/);
});

it("del intento de compra a la renovación, el fallo de cobro y la baja", async () => {
  const c = await iniciar(ana, org, "business");
  expect(c).toMatchObject({ amount: 109, init_point: null });
  await servidor("select public.attach_checkout($1, 'pre-1', 'https://mp.test/1')", [c.id]);
  // Volver a pulsar no crea otra compra.
  expect(await iniciar(ana, org, "business")).toMatchObject({ id: c.id, init_point: "https://mp.test/1" });

  // Registrar la tarjeta no da acceso: solo lo hace un cobro aprobado y por el importe exacto.
  await servidor("select public.sync_subscription('pre-1', 'authorized')");
  expect(await sub("pre-1")).toBeUndefined();
  expect(await cobrar("pre-1", "pago-0", 1)).toBe("no_coincide");
  expect(await sub("pre-1")).toBeUndefined();
  expect(await cobrar("no-existe", "pago-x")).toBe("desconocido");

  expect(await cobrar("pre-1", "pago-1")).toBe("aplicado");
  const s = await sub("pre-1");
  expect(s.status).toBe("active");
  expect(s.dias).toBeGreaterThan(30);
  expect(s.dias).toBeLessThan(35);
  expect(await cobrar("pre-1", "pago-1", 109, "now() + interval '1 year'")).toBe("repetido");
  expect((await sub("pre-1")).dias).toBeLessThan(35);
  expect((await db.query("select 1 from public.subscriptions where org_id = $1 and status = 'trialing'", [org])).rows).toEqual([]);
  await expect(iniciar(ana, org, "business")).rejects.toThrow("ya_suscrito");
  await expect(iniciar(ana, org, "basico")).rejects.toThrow("ya_suscrito");

  await servidor("select public.sync_subscription('pre-1', 'past_due')");
  expect((await sub("pre-1")).status).toBe("past_due");
  expect(await cobrar("pre-1", "pago-2", 109, "now() + interval '1 month'")).toBe("aplicado");
  expect((await sub("pre-1")).status).toBe("active");
  await servidor("select public.sync_subscription('pre-1', 'canceled')");
  await servidor("select public.sync_subscription('pre-1', 'past_due')"); // un aviso atrasado no la revive
  const fin = await sub("pre-1");
  expect(fin.status).toBe("canceled");
  expect(fin.dias).toBeGreaterThan(55); // conserva lo pagado
  expect((await iniciar(ana, org, "basico")).amount).toBe(45);
});

it("solo se venden los dos planes publicados, y ambos traen todas las aplicaciones", async () => {
  const u = await crearUsuario(db, "planes@a.test"), o = await crearEmpresa(db, u, "Planes");
  for (const p of ["inventario", "cotizaciones", "ventas", "cuentas-por-cobrar", "pro"]) await expect(iniciar(u, o, p)).rejects.toThrow("no_encontrado");
  const c = await iniciar(u, o, "basico");
  await servidor("select public.attach_checkout($1, 'pre-b', 'x')", [c.id]);
  expect(await cobrar("pre-b", "pago-b", 45)).toBe("aplicado");
  expect((await como(db, u, "select public.org_access($1) a", [o]))[0].a).toMatchObject({ apps: ["cotizaciones", "cuentas-por-cobrar", "inventario", "links-de-pago", "ventas"], max_users: 2, max_products: 1000 });
  await expect(iniciar(u, o, "business")).rejects.toThrow("ya_suscrito");
  expect(await como(db, beto, "select 1 from public.checkouts where org_id = $1 union all select 1 from public.subscription_payments where org_id = $1", [o])).toEqual([]);
});

it("quien pagó por adelantado no paga otra vez hasta la última semana, pero puede subir de plan", async () => {
  const u = await crearUsuario(db, "anual@a.test"), o = await crearEmpresa(db, u, "Anual");
  await db.query("update public.subscriptions set status = 'active', plan_id = 'basico', current_period_end = now() + interval '200 days' where org_id = $1", [o]);
  await expect(iniciar(u, o, "basico")).rejects.toThrow("plan_pagado");
  expect((await iniciar(u, o, "business")).amount).toBe(109);
  await db.query("update public.subscriptions set current_period_end = now() + interval '5 days' where org_id = $1", [o]);
  expect((await iniciar(u, o, "basico")).amount).toBe(45);
});

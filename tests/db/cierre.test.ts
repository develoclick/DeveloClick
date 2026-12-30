import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, adm: string, beto: string, jefe: string, org: string, orgB: string;
const rpc = async (u: string | null, llamada: string, p: unknown[] = []) => (await como(db, u, `select public.${llamada} r`, p))[0].r as Record<string, unknown>;
const cerrar = (u: string | null, nombre = "Empresa A", id = org) => rpc(u, "close_organization($1, $2, 'Ya no la uso')", [id, nombre]);
const contar = async (tabla: string, donde = "org_id = $1", p: unknown[] = [org]) => Number((await db.query<{ n: number }>(`select count(*) n from ${tabla} where ${donde}`, p)).rows[0].n);
const envejecer = (id = org) => db.query("update public.organizations set closed_at = now() - interval '31 days' where id = $1", [id]);

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, adm, beto, jefe] = await Promise.all(["ana@a.test", "eva@a.test", "adm@a.test", "beto@b.test", "jefe@d.test"].map((c) => crearUsuario(db, c)));
  await db.query("insert into public.platform_admins (user_id) values ($1)", [jefe]);
  org = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  await sumarMiembro(db, org, adm, "admin");
  // Una venta con cliente, deuda, caja y pago: así el borrado recorre las tablas enlazadas.
  const producto = await crearProducto(db, ana, org, { name: "Martillo", sku: "M-1", stock: 10, price: 20 });
  const cliente = (await db.query<{ id: string }>("insert into public.customers (org_id, name) values ($1, 'Cliente') returning id", [org])).rows[0].id;
  await rpc(ana, "open_cash($1, 50)", [org]);
  await rpc(ana, "register_sale($1, gen_random_uuid(), $2::jsonb, $3::jsonb, $4::jsonb)", [org,
    JSON.stringify({ currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, customer_id: cliente, due_on: "2099-01-01" }),
    JSON.stringify([{ product_id: producto, description: "Martillo", unit: "unidad", quantity: 2, unit_price: 20, discount: 0 }]), JSON.stringify([{ method: "cash", amount: 10 }])]);
  const informe = await rpc(ana, "report_payment($1, 'business', 1, 'yape', 'OP12345')", [org]);
  await rpc(jefe, "review_payment($1, true)", [informe.id]);
});

it("solo la persona dueña cierra, y con el nombre exacto", async () => {
  for (const u of [eva, adm, beto, jefe]) await expect(cerrar(u)).rejects.toThrow("sin_permiso");
  await expect(cerrar(null)).rejects.toThrow(/permission denied/);
  await expect(cerrar(ana, "Empresa B")).rejects.toThrow("nombre_no_coincide");
  await expect(como(db, ana, "update public.organizations set closed_at = now() where id = $1", [org])).rejects.toThrow(/permission denied/);
});

it("no se cierra con un cobro automático vigente ni con un enlace de pago vivo", async () => {
  await db.query("insert into public.checkouts (org_id, plan_id, amount, provider_ref, status) values ($1, 'business', 109, 'mp-1', 'pending')", [org]);
  await expect(cerrar(ana)).rejects.toThrow("suscripcion_activa");
  await db.query("select public.sync_subscription('mp-1', 'canceled')");
  await db.query("insert into public.subscriptions (org_id, plan_id, status, current_period_end, provider, provider_ref) values ($1, 'business', 'active', now() + interval '20 days', 'mercadopago', 'mp-2')", [org]);
  await expect(cerrar(ana)).rejects.toThrow("suscripcion_activa");
  await db.query("select public.sync_subscription('mp-2', 'canceled')");
});

it("al cerrar nadie puede trabajar, contratar ni invitar, y no se borra nada", async () => {
  expect(await cerrar(ana, "  empresa a ")).toMatchObject({ company: "Empresa A", emails: ["ana@a.test"] });
  await expect(cerrar(ana)).rejects.toThrow("cuenta_cerrada");
  expect(await rpc(ana, "org_access($1)", [org])).toMatchObject({ role: "owner", apps: [] });
  await expect(rpc(ana, "create_products($1, '[{\"name\":\"X\"}]'::jsonb)", [org])).rejects.toThrow();
  await expect(rpc(ana, "start_checkout($1, 'business')", [org])).rejects.toThrow("sin_permiso");
  await expect(rpc(ana, "report_payment($1, 'business', 1, 'yape', 'OP99999')", [org])).rejects.toThrow("sin_permiso");
  await expect(rpc(ana, "create_invitation($1, 'x@a.test', 'viewer')", [org])).rejects.toThrow("sin_permiso");
  expect(await como(db, ana, "update public.organizations set name = 'Otro' where id = $1 returning id", [org])).toEqual([]);
  expect(await contar("public.sales")).toBe(1);
  // La otra empresa sigue igual.
  expect((await rpc(beto, "org_access($1)", [orgB])).apps).not.toEqual([]);
});

it("no recibe avisos de su plan ni cuenta como cliente", async () => {
  const r = await rpc(jefe, "admin_overview()") as { paying: number; trials: number; closures: { id: string }[] };
  expect(r).toMatchObject({ paying: 0, trials: 1, closures: [{ id: org }] });
  await db.query("update public.subscriptions set current_period_end = now() + interval '1 day' where org_id in ($1, $2) and provider = 'manual'", [org, orgB]);
  const avisos = (await db.query<{ r: { org_id: string }[] }>("select public.due_notices() r")).rows[0].r;
  expect(avisos.map((a) => a.org_id)).toEqual([orgB]);
  const empresas = await rpc(jefe, "admin_companies()") as unknown as { id: string; stage: string }[];
  expect(empresas.find((e) => e.id === org)!.stage).toBe("cerrada");
});

it("solo la persona dueña reabre, y todo vuelve", async () => {
  for (const u of [eva, adm, beto, jefe]) await expect(rpc(u, "reopen_organization($1)", [org])).rejects.toThrow("sin_permiso");
  await rpc(ana, "reopen_organization($1)", [org]);
  expect((await rpc(ana, "org_access($1)", [org])).apps).toContain("ventas");
  await expect(rpc(ana, "reopen_organization($1)", [org])).rejects.toThrow("cuenta_no_cerrada");
});

it("quien fue invitado puede irse; la única persona dueña no", async () => {
  await rpc(eva, "leave_organization($1)", [org]);
  expect(await contar("public.memberships")).toBe(2);
  await expect(rpc(eva, "leave_organization($1)", [org])).rejects.toThrow("sin_permiso");
  await expect(rpc(ana, "leave_organization($1)", [org])).rejects.toThrow("ultimo_propietario");
  await sumarMiembro(db, org, eva, "employee");
});

it("el borrado exige equipo interno, cierre, 30 días, nombre y ningún comprobante en camino", async () => {
  const borrar = (u: string, nombre = "Empresa A") => rpc(u, "admin_delete_organization($1, $2)", [org, nombre]);
  await expect(borrar(ana)).rejects.toThrow("sin_permiso");
  await expect(rpc(ana, "admin_closure($1)", [org])).rejects.toThrow("sin_permiso");
  await expect(borrar(jefe)).rejects.toThrow("cuenta_no_cerrada");
  expect(await rpc(jefe, "admin_closure($1)", [org])).toBeNull();
  await cerrar(ana);
  await expect(borrar(jefe)).rejects.toThrow("plazo_no_cumplido");
  await envejecer();
  await expect(borrar(jefe, "Empresa B")).rejects.toThrow("nombre_no_coincide");
  await db.query("insert into public.electronic_documents (org_id, sale_id, type, series, number, status, is_demo, total, issued_on, currency) select $1, id, 2, 'BBB1', 1, 'sent', false, 40, current_date, 'PEN' from public.sales where org_id = $1", [org]);
  expect(await rpc(jefe, "admin_closure($1)", [org])).toMatchObject({ by: "ana@a.test", reason: "Ya no la uso", ready: true, waiting: 1 });
  await expect(borrar(jefe)).rejects.toThrow("comprobantes_en_proceso");
  await db.query("update public.electronic_documents set status = 'accepted' where org_id = $1", [org]);
  expect(await contar("public.sales")).toBe(1);
});

it("borra todo lo de esa empresa y nada de las demás; conserva lo que pagó", async () => {
  // Cualquier tabla con org_id, también las que se agreguen después.
  const tablas = (await db.query<{ t: string }>("select c.table_name t from information_schema.columns c join information_schema.tables t using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'org_id' and t.table_type = 'BASE TABLE'")).rows.map((x) => x.t);
  expect(tablas.length).toBeGreaterThan(20);
  const antesB = await Promise.all(tablas.map((t) => contar(`public.${t}`, "org_id = $1", [orgB])));
  const ingreso = Number(((await rpc(jefe, "admin_income()")) as { total: number }).total);
  expect(ingreso).toBeGreaterThan(0);

  expect(await rpc(jefe, "admin_delete_organization($1, 'Empresa A')", [org])).toEqual({ company: "Empresa A", emails: ["ana@a.test"], users: 1 });
  for (const t of tablas) expect(await contar(`public.${t}`), t).toBe(0);
  expect(await Promise.all(tablas.map((t) => contar(`public.${t}`, "org_id = $1", [orgB])))).toEqual(antesB);
  // Se borra el acceso de la dueña, no el de quien trabajaba con ella.
  expect(await contar("auth.users", "id = $1", [ana])).toBe(0);
  expect(await contar("auth.users", "id = $1", [eva])).toBe(1);
  const i = await rpc(jefe, "admin_income()") as { total: number; payments: { company: string; deleted: boolean }[] };
  expect(Number(i.total)).toBe(ingreso);
  expect(i.payments).toMatchObject([{ company: "Empresa A", deleted: true }]);
  for (const u of [beto, jefe]) await expect(como(db, u, "select * from private.closed_accounts")).rejects.toThrow(/permission denied/);
});

it("no borra el acceso de quien tiene otra empresa o es del equipo", async () => {
  const otra = await crearEmpresa(db, beto, "Empresa C"), interna = await crearEmpresa(db, jefe, "Interna");
  for (const [u, id, n] of [[beto, otra, "Empresa C"], [jefe, interna, "Interna"]] as const) {
    await cerrar(u, n, id);
    await envejecer(id);
    expect((await rpc(jefe, "admin_delete_organization($1, $2)", [id, n])).users).toBe(0);
    expect(await contar("auth.users", "id = $1", [u])).toBe(1);
  }
});

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, beto: string, jefe: string, org: string, orgB: string, producto: string;
type Empresa = Record<string, unknown> & { id: string; roles: Record<string, number>; areas: string[] };
type Evento = { key: string; company: string; email: string | null; area: string; action: string; entity: string };
const pedir = async <T>(llamada: string, p: unknown[] = []) => (await como(db, jefe, `select public.${llamada} r`, p))[0].r as T;
const eventos = (p = "") => pedir<Evento[]>(`admin_events(${p})`);

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, beto, jefe] = await Promise.all(["ana@a.test", "eva@a.test", "beto@b.test", "jefe@d.test"].map((c) => crearUsuario(db, c)));
  await db.query("insert into public.platform_admins (user_id) values ($1)", [jefe]);
  org = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  producto = await crearProducto(db, ana, org, { name: "Secreto industrial", sku: "SEC-1", stock: 10, price: 77.77 });
  await como(db, eva, "select public.record_movement($1, $2, 'out', 3)", [org, producto]);
  const items = JSON.stringify([{ product: producto, description: "Secreto industrial", unit: "unidad", quantity: 1, unit_price: 77.77, discount: 0 }]);
  await como(db, eva, "select public.register_sale($1, gen_random_uuid(), $2::jsonb, $3::jsonb, $4::jsonb)", [org, JSON.stringify({ currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, new_customer: { name: "Cliente reservado" } }), items, JSON.stringify([{ method: "cash", amount: 77.77 }])]);
});

it("solo el equipo de DeveloClick entra", async () => {
  for (const f of ["admin_dashboard()", "admin_companies()", `admin_company('${org}')`, "admin_events()", "admin_income()"]) {
    for (const u of [ana, eva, beto]) await expect(como(db, u, `select public.${f}`)).rejects.toThrow("sin_permiso");
    await expect(como(db, null, `select public.${f}`)).rejects.toThrow(/permission denied/);
  }
  for (const v of ["platform_events", "platform_usage", "company_status", "platform_income"]) await expect(como(db, jefe, `select * from private.${v}`)).rejects.toThrow(/permission denied/);
});

it("el registro dice qué, quién y cuándo, sin el contenido de la empresa", async () => {
  const e = await eventos(`p_org => '${org}'`);
  expect(e.map((x) => `${x.email} ${x.action} ${x.entity}`)).toEqual(expect.arrayContaining(["ana@a.test crear organizacion", "ana@a.test crear producto", "eva@a.test registrar movimiento", "eva@a.test registrar venta"]));
  // Registrarse no es usar: Empresa B todavía no hizo nada.
  expect((await pedir<Empresa[]>("admin_companies()")).find((x) => x.id === orgB)).toMatchObject({ ops: 0, last_use: null });
  // La salida de stock de la venta no aparece como otra operación.
  expect(e.filter((x) => x.entity === "movimiento")).toHaveLength(1);
  expect(Object.keys(e[0]).sort()).toEqual(["action", "area", "at", "company", "email", "entity", "key", "org_id"]);
  const todo = JSON.stringify([await eventos(), await pedir("admin_dashboard()"), await pedir("admin_companies()"), await pedir("admin_company($1)", [org]), await pedir("admin_income()")]);
  for (const reservado of ["Secreto", "SEC-1", "reservado", "77.77", "V-000001"]) expect(todo).not.toContain(reservado);
});

it("filtra por empresa, área, persona y fecha, y pagina sin repetir", async () => {
  expect(new Set((await eventos(`p_org => '${orgB}'`)).map((x) => x.company))).toEqual(new Set(["Empresa B"]));
  expect(await eventos("p_area => 'ventas'")).toMatchObject([{ email: "eva@a.test", action: "registrar", entity: "venta" }]);
  expect(new Set((await eventos("p_email => 'EVA@'")).map((x) => x.email))).toEqual(new Set(["eva@a.test"]));
  expect(await eventos("p_email => '%'")).toEqual([]);
  expect(await eventos("p_to => '2020-01-01'")).toEqual([]);
  await db.query("insert into public.audit_log (org_id, actor_id, action, entity) select $1, $2, 'crear', 'deuda' from generate_series(1, 60)", [orgB, beto]);
  const [a, b] = [await eventos("p_area => 'cobranzas'"), await eventos("p_area => 'cobranzas', p_page => 2")];
  expect([a.length, b.length]).toEqual([51, 10]);
  expect(new Set([...a.slice(0, 50), ...b].map((x) => x.key)).size).toBe(60);
});

it("cuenta equipo, planes y uso por empresa", async () => {
  const lista = await pedir<Empresa[]>("admin_companies()"), a = lista.find((x) => x.id === org)!;
  expect(lista).toHaveLength(2);
  expect(a).toMatchObject({ owner: "ana@a.test", members: 2, roles: { owner: 1, admin: 0, employee: 1, viewer: 0 }, stage: "prueba", products: 1, users: 2, own: false });
  expect(a.areas).toEqual(["inventario", "ventas"]);
  const f = await pedir<{ members: { email: string; ops: number }[]; daily: { ops: number }[]; ops: number }>("admin_company($1)", [org]);
  expect(f.members).toMatchObject([{ email: "ana@a.test", ops: 1 }, { email: "eva@a.test", ops: 2 }]);
  expect(f.daily).toHaveLength(30);
  expect(f.daily.reduce((t, d) => t + d.ops, 0)).toBe(f.ops);
  expect(await pedir("admin_company($1)", ["00000000-0000-0000-0000-000000000000"])).toBeNull();
});

it("el tablero cuadra con los datos y los ingresos solo suman lo confirmado", async () => {
  type T = { companies: number; users: number; seats: number; ops: number; active: number; signups: number; stages: Record<string, number>; daily: { ops: number }[]; areas: { ops: number }[]; funnel: Record<string, number> };
  let t = await pedir<T>("admin_dashboard(30)");
  expect(t).toMatchObject({ companies: 2, users: 3, seats: 3, active: 2, signups: 2, stages: { prueba: 2 }, funnel: { created: 2, loaded: 1, sold: 1, paid: 0 } });
  expect(t.daily.reduce((s, d) => s + d.ops, 0)).toBe(t.ops);
  expect(t.areas.reduce((s, d) => s + d.ops, 0)).toBe(t.ops);
  expect((await pedir<T>("admin_dashboard(9999)")).daily).toHaveLength(90);

  const informe = (await como(db, ana, "select public.report_payment($1, 'business', 1, 'yape', 'OP12345') r", [org]))[0].r as { id: string; amount: number };
  type I = { total: number; months: { amount: number }[]; payments: { company: string }[] };
  expect(Number((await pedir<I>("admin_income()")).total)).toBe(0);
  await como(db, jefe, "select public.review_payment($1, true)", [informe.id]);
  const i = await pedir<I>("admin_income()");
  expect(Number(i.total)).toBe(Number(informe.amount));
  expect(i.months).toHaveLength(12);
  expect(Number(i.months.at(-1)!.amount)).toBe(Number(informe.amount));
  expect(i.payments).toMatchObject([{ company: "Empresa A" }]);
  t = await pedir<T>("admin_dashboard(30)");
  expect(t.stages).toEqual({ activo: 1, prueba: 1 });
  expect(t.funnel.paid).toBe(1);
});

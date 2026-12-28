import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { MESES_DEL_ANUAL, PLANES, totalDe } from "@/lib/catalogo";
import { como, crearBase, crearEmpresa, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, beto: string, jefe: string, org: string, orgB: string;
const servidor = (sql: string, p: unknown[] = []) => db.transaction(async (tx) => { await tx.exec("set local role service_role"); return (await tx.query<Record<string, unknown>>(sql, p)).rows; });
const informar = (u: string, o: string, op: string, plan = "business", meses = 1, metodo = "yape") =>
  como(db, u, "select public.report_payment($1, $2, $3, $4, $5) r", [o, plan, meses, metodo, op]).then((r) => r[0].r as { id: string; amount: number });
const revisar = (u: string, id: string, ok: boolean, motivo: string | null = null) => como(db, u, "select public.review_payment($1, $2, $3) r", [id, ok, motivo]).then((r) => r[0].r as { until: string });
const vigentes = async (o: string) => (await db.query<{ plan_id: string; status: string; dias: number }>("select plan_id, status::text, round(extract(epoch from current_period_end - now()) / 86400)::int dias from public.subscriptions where org_id = $1 and status <> 'expired'", [o])).rows;
const resumen = async () => (await como(db, jefe, "select public.admin_overview() r"))[0].r as Record<string, number> & { reports: { reference: string }[]; ending: { id: string; last_use: string | null }[] };
const avisos = async () => (await servidor("select public.due_notices() r"))[0].r as { org_id: string; kind: string; trial: boolean; period_end: string; emails: string[] }[];

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, beto, jefe] = await Promise.all(["ana@a.test", "eva@a.test", "beto@b.test", "jefe@d.test"].map((c) => crearUsuario(db, c)));
  await db.query("insert into public.platform_admins (user_id) values ($1)", [jefe]);
  org = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
});

it("informar no activa nada, y solo el equipo confirma", async () => {
  await expect(informar(eva, org, "1234")).rejects.toThrow("sin_permiso");
  await expect(informar(beto, org, "1234")).rejects.toThrow("sin_permiso");
  await expect(informar(ana, org, "1;4")).rejects.toThrow("reporte_invalido");
  await expect(informar(ana, org, "1234", "business", 2)).rejects.toThrow("reporte_invalido");
  await expect(informar(ana, org, "1234", "nada")).rejects.toThrow("no_encontrado");
  const r = await informar(ana, org, " ab 123 ", "business", 3);
  expect(Number(r.amount)).toBe(327);
  await expect(informar(ana, org, "9999")).rejects.toThrow("reporte_pendiente");
  expect(await vigentes(org)).toMatchObject([{ status: "trialing" }]);
  await expect(revisar(ana, r.id, true)).rejects.toThrow("sin_permiso");
  for (const f of ["update public.payment_reports set status = 'approved'", "insert into public.billing_notices default values", "select public.due_notices()"]) await expect(como(db, ana, f)).rejects.toThrow(/permission denied/);
  await expect(como(db, ana, "select public.admin_overview()")).rejects.toThrow("sin_permiso");
  expect(await como(db, beto, "select 1 from public.payment_reports")).toEqual([]);
  expect(await como(db, eva, "select 1 from public.payment_reports")).toEqual([]);
  expect((await como(db, ana, "select reference from public.payment_reports"))[0]).toEqual({ reference: "AB123" });

  expect((await resumen()).reports).toMatchObject([{ reference: "AB123" }]);
  await expect(revisar(jefe, r.id, false)).rejects.toThrow("falta_motivo");
  await revisar(jefe, r.id, false, "No aparece");
  await expect(revisar(jefe, r.id, true)).rejects.toThrow("reporte_revisado");
  expect(await vigentes(org)).toMatchObject([{ status: "trialing" }]);
});

it("al confirmar se suman los días de prueba y las renovaciones; la operación no se reutiliza", async () => {
  await revisar(jefe, (await informar(ana, org, "AB123")).id, true); // un rechazo no bloquea corregirlo
  let [s, ...mas] = await vigentes(org);
  expect(mas).toEqual([]);
  expect(s).toMatchObject({ plan_id: "business", status: "active" });
  expect(s.dias).toBeGreaterThanOrEqual(14 + 28);
  expect(s.dias).toBeLessThanOrEqual(14 + 31);
  const antes = s.dias;
  await revisar(jefe, (await informar(ana, org, "AB124")).id, true);
  [s, ...mas] = await vigentes(org);
  expect(mas).toEqual([]);
  expect(s.dias).toBeGreaterThanOrEqual(antes + 28);
  await expect(revisar(jefe, (await informar(beto, orgB, "ab123")).id, true)).rejects.toThrow("operacion_repetida");
});

it("cifras: el plan completo no se duplica con aplicaciones sueltas, y las pruebas no cuentan como ingreso", async () => {
  await db.query("insert into public.subscriptions (org_id, plan_id, status, current_period_end) values ($1, 'ventas', 'active', now() + interval '20 days')", [org]);
  const r = await resumen();
  expect(r).toMatchObject({ mrr: 29, paying: 1, trials: 1, signups_30d: 2, active_7d: 0 });
  expect(r.ending).toEqual([]);
  await db.query("update public.subscriptions set current_period_end = now() + interval '2 days' where org_id = $1", [orgB]);
  expect((await resumen()).ending).toMatchObject([{ id: orgB, last_use: null }]);
});

it("avisos: una vez por vencimiento, y no a quien ya informó su pago o tiene otro plan", async () => {
  expect(await avisos()).toEqual([]); // orgB vence en 2 días, pero su pago está en revisión
  const [{ id }] = (await db.query<{ id: string }>("select id from public.payment_reports where org_id = $1", [orgB])).rows;
  await revisar(jefe, id, false, "Repetida");
  const [a, ...mas] = await avisos();
  expect(mas).toEqual([]);
  expect(a).toMatchObject({ org_id: orgB, kind: "por_vencer", trial: true, emails: ["beto@b.test"] });
  await servidor("insert into public.billing_notices (org_id, kind, period_end) values ($1, $2, $3)", [a.org_id, a.kind, a.period_end]);
  expect(await avisos()).toEqual([]);
  await db.query("update public.subscriptions set current_period_end = now() - interval '1 day' where org_id = $1", [orgB]);
  expect(await avisos()).toMatchObject([{ org_id: orgB, kind: "vencido" }]);
  await db.query("update public.subscriptions set current_period_end = now() - interval '9 days' where org_id = $1", [orgB]);
  expect(await avisos()).toEqual([]);
});

describe("año adelantado y cambio de plan", () => {
  const nueva = async (n: string) => { const u = await crearUsuario(db, `${n}@c.test`), o = await crearEmpresa(db, u, n); await db.query("update public.subscriptions set status = 'expired' where org_id = $1", [o]); return [u, o] as const; };
  let op = 0;
  const pagar = async (u: string, o: string, plan: string, meses: number) => { const r = await informar(u, o, `OP-${++op}000`, plan, meses); return { ...r, ...(await revisar(jefe, r.id, true)) }; };

  it("el año cuesta 10 meses, igual en la web y en la base", async () => {
    const [u, o] = await nueva("importes");
    for (const p of PLANES) for (const m of [1, 3, 6, 12]) {
      const r = await informar(u, o, `IM-${p.id.slice(0, 3)}${m}`, p.id, m);
      expect(Number(r.amount)).toBe(totalDe(p, m));
      await revisar(jefe, r.id, false, "Prueba");
    }
    expect(totalDe(PLANES[1], 12)).toBe(109 * MESES_DEL_ANUAL);
    await expect(informar(u, o, "PRO1", "pro")).rejects.toThrow("no_encontrado");
  });

  it("da 12 meses y cuenta como 10 en el ingreso mensual", async () => {
    const [u, o] = await nueva("anio"), antes = Number((await resumen()).mrr);
    await pagar(u, o, "business", 12);
    const [s] = await vigentes(o);
    expect(s.dias).toBeGreaterThanOrEqual(365);
    expect(s.dias).toBeLessThanOrEqual(366);
    expect(Number((await resumen()).mrr) - antes).toBeCloseTo((29 * 10) / 12, 1);
  });

  it("al subir de plan, lo pagado sin usar se convierte en días del mayor", async () => {
    const [u, o] = await nueva("sube");
    await pagar(u, o, "basico", 12);
    const [b] = await vigentes(o);
    await pagar(u, o, "business", 1);
    const v = await vigentes(o);
    expect(v).toMatchObject([{ plan_id: "business", status: "active" }]);
    const esperado = (b.dias * 45) / 109;
    expect(v[0].dias).toBeGreaterThanOrEqual(Math.floor(esperado + 28) - 1);
    expect(v[0].dias).toBeLessThanOrEqual(Math.ceil(esperado + 31) + 1);
  });

  it("al bajar, primero se termina el mayor; y volver a subir no cuenta días dos veces", async () => {
    const [u, o] = await nueva("baja");
    await pagar(u, o, "business", 3);
    const n = (await vigentes(o))[0].dias;
    await pagar(u, o, "basico", 6);
    const v = await vigentes(o), basico = v.find((x) => x.plan_id === "basico")!;
    expect(v.find((x) => x.plan_id === "business")!.dias).toBe(n);
    expect(basico.dias - n).toBeGreaterThanOrEqual(180);
    await pagar(u, o, "business", 1);
    const [f, ...mas] = await vigentes(o);
    expect(mas).toEqual([]);
    const esperado = n + ((basico.dias - n) * 45) / 109;
    expect(f.dias).toBeGreaterThanOrEqual(Math.floor(esperado + 28) - 1);
    expect(f.dias).toBeLessThanOrEqual(Math.ceil(esperado + 31) + 1);
  });
});

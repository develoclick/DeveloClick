import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearUsuario, sumarMiembro, type Fila } from "./ayuda";

let db: PGlite, ana: string, eva: string, beto: string, org: string, otra: string;
const ajustes = (u: string, o: string, demo = false) => como(db, u, "select public.save_invoice_settings($1, $2::jsonb, 'r', 't')", [o, JSON.stringify({ is_demo: demo, zero_tax_code: 8, series: [{ type: 1, base: 1, series: "F001", next_number: 1 }, { type: 2, base: 2, series: "B001", next_number: 1 }, { type: 3, base: 1, series: "FC01", next_number: 1 }, { type: 3, base: 2, series: "BC01", next_number: 1 }] })]);
const vender = async (u = ana, o = org) => (await como(db, u, "select public.register_sale($1, $2, $3::jsonb, $4::jsonb, $5::jsonb) id",
  [o, randomUUID(), JSON.stringify({ currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true }), JSON.stringify([{ description: "x", quantity: 2, unit_price: 59 }]), JSON.stringify([{ method: "cash", amount: 118 }])]))[0].id as string;
const reservar = async (venta: string, tipo = 2, u = ana, o = org) => (await como(db, u, "select public.reserve_document($1, $2, $3::smallint) id", [o, venta, tipo]))[0].id as string;
const servidor = (sql: string, p: unknown[] = []) => db.transaction(async (tx) => { await tx.exec("set local role service_role"); return (await tx.query<Fila>(sql, p)).rows; });
const terminar = (id: string, estado: string) => servidor("select public.finish_document($1, $2::public.document_status, '{}')", [id, estado]);
const tomar = async (n = 25) => (await servidor("select public.claim_documents($1) d", [n]))[0].d as Fila[];
const envejecer = (que = "1 hour") => db.query(`update public.electronic_documents set created_at = now() - interval '${que}'`);
const reporte = async (u: string, o = org) => (await como(db, u, "select public.accountant_report($1, current_date - 40, current_date + 1) d", [o]))[0].d as Record<string, Fila[]>;
const atender = async (u: string) => (await como(db, u, "select public.documents_attention($1) d", [org]))[0].d;

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, beto] = await Promise.all(["ana@a.test", "eva@a.test", "beto@b.test"].map((c) => crearUsuario(db, c)));
  org = await crearEmpresa(db, ana, "Empresa A");
  otra = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  await ajustes(ana, org);
  await ajustes(beto, otra);
});

it("la consulta diaria toma cada comprobante una vez, sin dejar que una empresa acapare el turno", async () => {
  await expect(como(db, ana, "select public.claim_documents(5)")).rejects.toThrow(/permission denied/);
  for (let i = 0; i < 7; i++) await terminar(await reservar(await vender()), "sent");
  await terminar(await reservar(await vender(beto, otra), 2, beto, otra), "sent");
  await terminar(await reservar(await vender()), "accepted");
  // Recién emitidos: todavía puede haber una emisión en curso.
  expect(await tomar()).toEqual([]);
  await envejecer();
  const primera = await tomar();
  expect(primera.filter((d) => d.org_id === org)).toHaveLength(5);
  expect(primera.filter((d) => d.org_id === otra)).toMatchObject([{ company: "Empresa B", emails: ["beto@b.test"], status: "sent" }]);
  expect(await tomar()).toHaveLength(2);
  expect(await tomar()).toEqual([]);
  await db.query("update public.electronic_documents set checked_at = now() - interval '1 day'");
  expect(await tomar(3)).toHaveLength(3);
  // Si la cuenta pasa a ser de prueba, los reales no se buscan ahí.
  await db.query("update public.electronic_documents set checked_at = null");
  await ajustes(ana, org, true);
  expect((await tomar()).every((d) => d.org_id === otra)).toBe(true);
  await ajustes(ana, org);
  await envejecer("70 days");
  await db.query("update public.electronic_documents set checked_at = null");
  expect(await tomar()).toEqual([]);
});

it("avisa de lo rechazado hasta que se resuelve, y de lo que tarda", async () => {
  await db.query("delete from public.electronic_documents");
  expect(await atender(ana)).toEqual({ failed: 0, waiting: 0 });
  const v = await vender(), d = await reservar(v);
  await terminar(d, "sent");
  expect(await atender(ana)).toEqual({ failed: 0, waiting: 0 });
  await envejecer("4 days");
  expect(await atender(eva)).toEqual({ failed: 0, waiting: 1 });
  await terminar(d, "rejected");
  expect(await atender(ana)).toEqual({ failed: 1, waiting: 0 });
  expect(await atender(beto)).toEqual({ failed: 0, waiting: 0 });
  await terminar(await reservar(v), "accepted");
  expect(await atender(ana)).toEqual({ failed: 0, waiting: 0 });
});

it("el reporte separa lo emitido, lo que falta y lo de otro sistema, y nadie ve el de otra empresa", async () => {
  await db.query("delete from public.electronic_documents");
  await db.query("delete from public.sales");
  const con = await vender(), sin = await vender(), externa = await vender(), prueba = await vender();
  await terminar(await reservar(con), "accepted");
  await terminar(await reservar(con, 3), "accepted");
  await como(db, ana, "select public.set_external_document($1, $2, 'E001-7')", [org, externa]);
  await ajustes(ana, org, true);
  await terminar(await reservar(prueba), "accepted");
  await ajustes(ana, org);
  const r = await reporte(ana);
  expect(r.documents).toMatchObject([{ type: 2, total: 118, subtotal: 100, tax: 18, replaced: true }, { type: 3, ref: expect.stringMatching(/^B001-/) }]);
  expect(r.external).toMatchObject([{ document: "E001-7", total: 118 }]);
  // Un comprobante de prueba no vale: esa venta sigue sin comprobante.
  expect(r.undocumented.map((x) => x.sale_id).sort()).toEqual([sin, prueba].sort());
  expect(await reporte(beto)).toEqual({ documents: [], external: [], undocumented: [], returns: [], purchases: [] });
  await expect(db.transaction(async (tx) => { await tx.exec("set local role anon"); await tx.query("select public.accountant_report($1, current_date, current_date)", [org]); })).rejects.toThrow(/permission denied/);
});

it("las compras solo salen para quien puede ver costos", async () => {
  await db.query("insert into public.suppliers (org_id, name, tax_id) values ($1, 'Aceros', '20600695771')", [org]);
  await db.query(`insert into public.purchases (org_id, client_key, number, code, supplier_id, document, bought_on, currency, tax_rate, tax_included, subtotal, tax, total, paid)
    select $1, gen_random_uuid(), 1, 'C-1', id, 'F009-1', current_date, 'PEN', 18, true, 100, 18, 118, 118 from public.suppliers where org_id = $1`, [org]);
  expect((await reporte(ana)).purchases).toMatchObject([{ code: "C-1", supplier_tax_id: "20600695771", document: "F009-1", tax: 18 }]);
  expect((await reporte(eva)).purchases).toEqual([]);
});

import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, vera: string, beto: string, org: string;
const SERIES = [{ type: 1, base: 1, series: "F001", next_number: 10 }, { type: 2, base: 2, series: "B001", next_number: 1 }, { type: 3, base: 1, series: "FC01", next_number: 1 }, { type: 3, base: 2, series: "BC01", next_number: 1 }];
const AJUSTES = { is_demo: false, zero_tax_code: 8, series: SERIES };
const guardar = (u: string, o: string, d: object = AJUSTES, ruta: string | null = "ruta", token: string | null = "token") =>
  como(db, u, "select public.save_invoice_settings($1, $2::jsonb, $3, $4)", [o, JSON.stringify(d), ruta, token]);
const vender = (total = 118, moneda = "PEN") => como(db, ana, "select public.register_sale($1, $2, $3::jsonb, $4::jsonb, $5::jsonb) id",
  [org, randomUUID(), JSON.stringify({ currency: moneda, tax_name: "IGV", tax_rate: 18, tax_included: true }), JSON.stringify([{ description: "x", quantity: 1, unit_price: total }]), JSON.stringify(total ? [{ method: "cash", amount: total }] : [])]).then((r) => r[0].id as string);
const reservar = (u: string, venta: string, tipo: number) => como(db, u, "select public.reserve_document($1, $2, $3::smallint) id", [org, venta, tipo]).then((r) => r[0].id as string);
const doc = async (id: string) => (await db.query<{ series: string; number: number; status: string }>("select series, number, status from public.electronic_documents where id = $1", [id])).rows[0];
const terminar = (id: string, estado: string) => db.transaction(async (tx) => { await tx.exec("set local role service_role"); await tx.query("select public.finish_document($1, $2::public.document_status, '{\"message\":\"m\"}')", [id, estado]); });
const anular = (v: string) => como(db, ana, "select public.void_sale($1, $2, 'motivo')", [org, v]);

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, vera, beto] = await Promise.all(["ana@a.test", "eva@a.test", "vera@a.test", "beto@b.test"].map((c) => crearUsuario(db, c)));
  org = await crearEmpresa(db, ana, "Empresa A");
  await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  await sumarMiembro(db, org, vera, "viewer");
});

it("las credenciales no las lee nadie y solo las cambia quien administra", async () => {
  await expect(reservar(ana, await vender(), 1)).rejects.toThrow("facturacion_sin_configurar");
  for (const u of [eva, vera, beto]) await expect(guardar(u, org)).rejects.toThrow("sin_permiso");
  await expect(guardar(ana, org, AJUSTES, null, null)).rejects.toThrow("faltan_credenciales");
  await guardar(ana, org);
  await expect(como(db, ana, "select token_cipher from public.invoice_settings")).rejects.toThrow(/permission denied/);
  await expect(como(db, ana, "select route_cipher from public.invoice_settings")).rejects.toThrow(/permission denied/);
  expect(await como(db, beto, "select is_demo from public.invoice_settings")).toEqual([]);
  await guardar(ana, org, AJUSTES, null, null);
  expect((await db.query("select token_cipher t from public.invoice_settings")).rows).toEqual([{ t: "token" }]);
  expect(JSON.stringify((await db.query("select data from public.audit_log where entity = 'facturacion'")).rows)).not.toMatch(/"(ruta|token)"/);
  await expect(guardar(ana, org, { ...AJUSTES, series: [{ type: 1, base: 1, series: "B001", next_number: 1 }] })).rejects.toThrow(/check constraint/);
  const mx = (await como(db, beto, "select public.create_organization('Mexicana', 'MX', 'MXN') id"))[0].id as string;
  await db.query("update public.subscriptions set org_id = $1 where org_id = (select org_id from public.memberships where user_id = $2 and org_id <> $1 limit 1)", [mx, beto]);
  await expect(guardar(beto, mx)).rejects.toThrow("solo_peru");
});

it("numera seguido, un reintento usa el mismo número y el resultado solo lo escribe el servidor", async () => {
  const v1 = await vender(), v2 = await vender();
  const a = await reservar(eva, v1, 1);
  expect(await doc(a)).toEqual({ series: "F001", number: 10, status: "pending" });
  expect(await reservar(eva, v1, 1)).toBe(a);
  await expect(reservar(eva, v1, 2)).rejects.toThrow("comprobante_ya_existe");
  expect((await doc(await reservar(ana, v2, 1))).number).toBe(11);
  await expect(reservar(vera, await vender(), 2)).rejects.toThrow("sin_permiso");
  await expect(como(db, ana, "select public.finish_document($1, 'accepted', '{}')", [a])).rejects.toThrow(/permission denied/);
  await expect(como(db, ana, "update public.electronic_documents set status = 'accepted'")).rejects.toThrow(/permission denied/);
  expect(await como(db, beto, "select 1 from public.electronic_documents where org_id = $1", [org])).toEqual([]);
  await expect(reservar(ana, await vender(10, "USD"), 1)).rejects.toThrow("comprobante_solo_soles");
  await expect(reservar(ana, await vender(0), 1)).rejects.toThrow("comprobante_en_cero");
});

it("lo rechazado sin registrar se descarta y su número se reutiliza", async () => {
  const v = await vender(), a = await reservar(ana, v, 2), n = (await doc(a)).number;
  await expect(como(db, ana, "select public.discard_document($1, $2)", [org, a])).rejects.toThrow("estado_invalido");
  await terminar(a, "error");
  await expect(como(db, eva, "select public.discard_document($1, $2)", [org, a])).rejects.toThrow("sin_permiso");
  await como(db, ana, "select public.discard_document($1, $2)", [org, a]);
  expect((await doc(await reservar(ana, v, 1))).series).toBe("F001"); // ahora puede ser factura
  expect((await doc(await reservar(ana, await vender(), 2))).number).toBe(n);
});

it("una venta facturada no se anula sin baja o nota de crédito", async () => {
  const v1 = await vender(), f = await reservar(ana, v1, 1);
  await expect(reservar(ana, v1, 3)).rejects.toThrow("comprobante_no_emitido");
  await terminar(f, "accepted");
  await expect(anular(v1)).rejects.toThrow("venta_con_comprobante");
  await expect(reservar(eva, v1, 3)).rejects.toThrow("sin_permiso");
  const nc = await reservar(ana, v1, 3);
  expect((await doc(nc)).series).toBe("FC01");
  await expect(anular(v1)).rejects.toThrow("venta_con_comprobante");
  await terminar(nc, "accepted");
  await anular(v1);

  const v2 = await vender(), b = await reservar(ana, v2, 2);
  await terminar(b, "accepted");
  await terminar(b, "voiding");
  await terminar(b, "sent"); // respuesta tardía: no deshace la baja
  expect((await doc(b)).status).toBe("voiding");
  await terminar(b, "voided");
  await anular(v2);
  await expect(reservar(ana, v2, 2)).rejects.toThrow("estado_invalido");
});

it("los comprobantes de prueba no bloquean la venta ni la numeración real", async () => {
  await guardar(ana, org, { ...AJUSTES, is_demo: true }, null, null);
  const v = await vender(), d = await reservar(ana, v, 1);
  await terminar(d, "accepted");
  await guardar(ana, org, { ...AJUSTES, series: SERIES.map((s) => ({ ...s, next_number: 500 })) }, null, null);
  const real = await reservar(ana, v, 1);
  expect(real).not.toBe(d);
  expect((await doc(real)).number).toBe(500);
});

it("el número de otro sistema lo anota quien vende, queda en el historial y no convive con uno emitido aquí", async () => {
  const anotar = (u: string, v: string, n: string | null) => como(db, u, "select public.set_external_document($1, $2, $3)", [org, v, n]);
  const leer = async (v: string) => (await como(db, ana, "select external_document n from public.sale_list where id = $1", [v]))[0].n;
  const v = await vender();
  for (const u of [vera, beto]) await expect(anotar(u, v, "EB01-1")).rejects.toThrow("sin_permiso");
  await expect(como(db, ana, "update public.sales set external_document = 'x' where id = $1", [v])).rejects.toThrow(/permission denied/);
  await anotar(eva, v, "  EB01-1 ");
  expect(await leer(v)).toBe("EB01-1");
  await expect(anotar(ana, v, "x".repeat(41))).rejects.toThrow("numero_largo");
  await anotar(ana, v, " ");
  expect(await leer(v)).toBeNull();
  const h = await db.query("select data ->> 'antes' antes, data ->> 'numero' numero from public.audit_log where entity = 'comprobante externo' and entity_id = $1 order by id", [v]);
  expect(h.rows).toEqual([{ antes: null, numero: "EB01-1" }, { antes: "EB01-1", numero: null }]);
  await anular(v);
  await expect(anotar(ana, v, "EB01-2")).rejects.toThrow("venta_anulada");
  const otra = (await como(db, beto, "select id from public.organizations limit 1"))[0].id;
  await expect(como(db, beto, "select public.set_external_document($1, $2, 'E-1')", [otra, await vender()])).rejects.toThrow(/no_encontrado|app_no_contratada/);
});

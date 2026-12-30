import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite, ana: string, eva: string, vera: string, beto: string, org: string, orgB: string, hoy: string, yape: string;
const servidor = (sql: string, p: unknown[]) => db.transaction(async (tx) => { await tx.exec("set local role service_role"); return (await tx.query<{ r: Record<string, unknown> }>(sql, p)).rows[0].r; });
const vender = (pagado = 0, total = 100) => como(db, eva, "select public.register_sale($1, $2, $3::jsonb, $4::jsonb, $5::jsonb) id", [org, randomUUID(),
  JSON.stringify({ currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, due_on: hoy, note: "nota reservada", customer: { name: `Reservado ${randomUUID().slice(0, 6)}` } }),
  JSON.stringify([{ description: "Martillo", quantity: 2, unit: "unidad", unit_price: total / 2 }]), JSON.stringify(pagado ? [{ method: "cash", amount: pagado }] : [])]).then((r) => r[0].id as string);
const cobrar = (u: string, venta: string, doc: number | null = null, o = org) => como(db, u, "select public.charge_sale_with_link($1, $2, $3, $4::smallint) id", [o, venta, hoy, doc]).then((r) => r[0].id as string);
const cobro = async (venta: string) => (await como(db, vera, "select collection from public.sale_list where id = $1", [venta]))[0].collection;
const confirmar = (link: string) => como(db, eva, "select public.confirm_payment_link($1, $2, 'wallet', 'OP1', $3)", [org, link, hoy]);
const token = async (link: string) => (await db.query<{ token: string }>("select token from public.payment_links where id = $1", [link])).rows[0].token;
const publico = async (link: string) => servidor("select public.public_payment_link($1) r", [await token(link)]);
const avisar = async (link: string) => servidor("select public.report_link_payment($1, $2, 'Cliente', '123456') r", [await token(link), yape]);
const anular = (venta: string) => como(db, ana, "select public.void_sale($1, $2, 'Se arrepintió')", [org, venta]);

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, vera, beto] = await Promise.all(["ana@a.test", "eva@a.test", "vera@a.test", "beto@b.test"].map((c) => crearUsuario(db, c)));
  org = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  await sumarMiembro(db, org, vera, "viewer");
  hoy = (await db.query<{ d: string }>("select private.org_today($1)::text d", [org])).rows[0].d;
  yape = (await como(db, ana, "select public.add_collection_account($1, $2::jsonb) id", [org, JSON.stringify({ method: "wallet", label: "Yape", holder: "Ana", number: "900 000 001", currency: "PEN" })]))[0].id as string;
});

it("la venta pasa de esperar el pago a pagada, y el link enseña su detalle sin datos del cliente", async () => {
  const v = await vender();
  expect(await cobro(v)).toBe("credit");
  const l = await cobrar(eva, v, 2);
  expect(await cobrar(eva, v, 2)).toBe(l); // dos clics no hacen dos links
  expect(await cobro(v)).toBe("waiting");
  const p = await publico(l);
  expect(p).toMatchObject({ amount: 100, sale: { code: "V-000001", total: 100, returned: 0, items: [{ description: "Martillo", quantity: 2, unit: "unidad", total: 100 }] }, document: null });
  expect(JSON.stringify(p)).not.toMatch(/Reservado|reservada|@a\.test/);
  await avisar(l);
  expect(await cobro(v)).toBe("reported");
  await confirmar(l);
  expect(await cobro(v)).toBe("paid");
  expect(await como(db, ana, "select pending_document, paid::float, credit::float from public.sale_list where id = $1", [v])).toEqual([{ pending_document: 2, paid: 0, credit: 100 }]);
  await expect(cobrar(eva, v)).rejects.toThrow("venta_sin_saldo");
  // Ya pagada, el cliente ve su comprobante solo si es real y SUNAT lo aceptó.
  const poner = (demo: boolean, estado: string, n: number) => db.query("insert into public.electronic_documents (org_id, sale_id, type, series, number, is_demo, issued_on, currency, total, status, pdf_url) values ($1, $2, 2, 'B001', $3, $4, $5, 'PEN', 100, $6::public.document_status, 'https://ejemplo.test/b.pdf')", [org, v, n, demo, hoy, estado]);
  await poner(true, "accepted", 1);
  await poner(false, "rejected", 1);
  expect((await publico(l)).document).toBeNull();
  await poner(false, "accepted", 2);
  expect((await publico(l)).document).toEqual({ type: 2, series: "B001", number: 2, url: "https://ejemplo.test/b.pdf" });
});

it("estados con adelanto, abono parcial y sin link", async () => {
  expect(await cobro(await vender(100))).toBe("paid");
  const v = await vender(40);
  expect(await cobro(v)).toBe("partial");
  const l = await cobrar(ana, v);
  expect(await publico(l)).toMatchObject({ amount: 60, sale: { total: 100 } });
  // Un abono por otro lado: ese link pide de más, y se crea otro por lo que queda.
  const [{ id }] = await como(db, ana, "select id from public.receivables where sale_id = $1", [v]);
  await como(db, eva, "select public.record_receivable_payment($1, $2, gen_random_uuid(), 10, 'cash', null, $3)", [org, id, hoy]);
  expect(await publico(l)).toMatchObject({ state: "outdated", accounts: [], sale: null });
  const otro = await cobrar(ana, v);
  expect(otro).not.toBe(l);
  await confirmar(otro);
  expect(await cobro(v)).toBe("paid");
  await expect(cobrar(ana, await vender(100))).rejects.toThrow("venta_sin_saldo");
});

it("anular la venta cierra su link, pero no con un aviso de pago sin revisar", async () => {
  const v = await vender(), l = await cobrar(eva, v);
  await avisar(l);
  await expect(anular(v)).rejects.toThrow("aviso_sin_revisar");
  expect(await cobro(v)).toBe("reported");
  const [{ id }] = await como(db, ana, "select id from public.payment_link_reports where link_id = $1", [l]);
  await como(db, ana, "select public.reject_link_report($1, $2, 'No llegó')", [org, id]);
  await anular(v);
  expect(await cobro(v)).toBe("voided");
  expect(await publico(l)).toMatchObject({ state: "canceled", accounts: [], sale: null });
  await expect(cobrar(ana, v)).rejects.toThrow("venta_sin_saldo");
});

it("solo cobra quien puede escribir y dentro de su empresa", async () => {
  const v = await vender();
  await expect(cobrar(vera, v)).rejects.toThrow("sin_permiso");
  await expect(cobrar(beto, v)).rejects.toThrow("sin_permiso");
  await expect(cobrar(beto, v, null, orgB)).rejects.toThrow("venta_sin_saldo");
  await expect(cobrar(ana, v, 3)).rejects.toThrow(/check/);
  await expect(como(db, null, "select public.charge_sale_with_link($1, $2, $3)", [org, v, hoy])).rejects.toThrow(/permission denied/);
  expect(await como(db, beto, "select 1 from public.sale_list")).toEqual([]);
  await expect(como(db, ana, "update public.sales set pending_document = 1 where id = $1", [v])).rejects.toThrow(/permission denied/);
});

it("vendida con link, no emite hasta el pago; antes, solo quien administra y diciendo que entregó", async () => {
  const serie = (type: number, base: number, series: string) => ({ type, base, series, next_number: 50 });
  await como(db, ana, "select public.save_invoice_settings($1, $2::jsonb, 'r', 't')", [org, JSON.stringify({ is_demo: false, zero_tax_code: 8, series: [serie(1, 1, "F001"), serie(2, 2, "B001"), serie(3, 1, "FC01"), serie(3, 2, "BC01")] })]);
  const conLink = async () => { const v = await vender(); const [{ id }] = await como(db, eva, "select public.charge_sale_with_link($1, $2, $3, 2::smallint, true) id", [org, v, hoy]); return [v, id as string]; };
  const reservar = (u: string, v: string, entregado = false, tipo = 2) => como(db, u, "select public.reserve_document($1, $2, $3::smallint, null, $4) id", [org, v, tipo, entregado]).then((x) => x[0].id as string);
  const doc = async (id: string) => (await db.query("select number, before_payment, created_by_email from public.electronic_documents where id = $1", [id])).rows[0];

  const [v, l] = await conLink();
  for (const t of [1, 2]) await expect(reservar(eva, v, true, t)).rejects.toThrow("comprobante_sin_pago");
  await expect(reservar(ana, v)).rejects.toThrow("comprobante_sin_entrega");
  // Renovar o anular el link no abre la puerta.
  await cobrar(eva, v, 2);
  await expect(reservar(eva, v)).rejects.toThrow("comprobante_sin_pago");
  await como(db, ana, "select public.cancel_payment_link($1, $2, 'prueba')", [org, l]);
  await expect(reservar(eva, v)).rejects.toThrow("comprobante_sin_pago");
  // El aviso del cliente tampoco; el pago confirmado sí, también para un empleado. Nada gastó un número.
  const otro = await cobrar(eva, v, 2);
  await avisar(otro);
  await expect(reservar(eva, v)).rejects.toThrow("comprobante_sin_pago");
  await confirmar(otro);
  expect(await doc(await reservar(eva, v))).toEqual({ number: 50, before_payment: false, created_by_email: "eva@a.test" });

  const [w] = await conLink(), d = await reservar(ana, w, true);
  expect(await doc(d)).toEqual({ number: 51, before_payment: true, created_by_email: "ana@a.test" });
  expect(await reservar(eva, w)).toBe(d); // ya existe: reintentar no se bloquea
  // Una venta al crédito emite como siempre, aunque después tenga un link.
  const c = await vender();
  await cobrar(eva, c);
  expect(await doc(await reservar(eva, c))).toMatchObject({ before_payment: false });
});

it("«sin comprobante» solo reúne las ventas vigentes a las que les falta", async () => {
  const falta = async (v: string, u = eva) => (await como(db, u, "select undocumented u from public.sale_list where id = $1", [v]))[0]?.u;
  const demo = (si: boolean) => db.query("update public.invoice_settings set is_demo = $2 where org_id = $1", [org, si]);
  const poner = (v: string, estado: string, n: number, prueba = false) => db.query("insert into public.electronic_documents (org_id, sale_id, type, series, number, is_demo, issued_on, currency, total, status) values ($1, $2, 2, 'B009', $3, $4, $5, 'PEN', 100, $6::public.document_status)", [org, v, n, prueba, hoy, estado]);
  const v = await vender(100);
  expect(await falta(v)).toBe(true);
  expect(await falta(v, beto)).toBeUndefined();
  await poner(v, "rejected", 1); await poner(v, "voided", 2);
  expect(await falta(v)).toBe(true);
  // Una prueba cubre a la cuenta de prueba, no a la real.
  await poner(v, "sent", 1, true);
  expect(await falta(v)).toBe(true);
  await demo(true);
  expect(await falta(v)).toBe(false);
  await demo(false);
  await poner(v, "accepted", 3);
  expect(await falta(v)).toBe(false);
  const [e, a, x] = [await vender(100), await vender(100), await vender(100)];
  await poner(e, "error", 4);
  expect(await falta(e)).toBe(true);
  await como(db, eva, "select public.set_external_document($1, $2, 'E001-7')", [org, a]);
  await anular(x);
  expect([await falta(a), await falta(x)]).toEqual([false, false]);
});

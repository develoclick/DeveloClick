import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite;
let ana: string, eva: string, vera: string, beto: string, org: string, orgB: string, prod: string, cli: string;
const HOY = "(now() at time zone 'America/Lima')::date";
type Linea = { description: string; quantity: number; unit_price: number; discount?: number; product_id?: string };
const vender = (u: string, lineas: Linea[], pagos: { method: string; amount: number }[], datos: object = {}, o = org) =>
  como(db, u, "select public.register_sale($1, $2, $3::jsonb, $4::jsonb, $5::jsonb) id", [o, randomUUID(), JSON.stringify({ currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, ...datos }), JSON.stringify(lineas), JSON.stringify(pagos)]).then((r) => r[0].id as string);
const cemento = (precio: number, descuento = 0): Linea => ({ description: "Cemento", quantity: 1, unit_price: precio, discount: descuento, product_id: prod });
const total = (n: number) => [{ method: "cash", amount: n }];
const ajustar = (costos: boolean, tope: number | null) => como(db, ana, "update public.organizations set employee_sees_costs = $2, employee_max_discount = $3 where id = $1 returning id", [org, costos, tope]);

beforeAll(async () => {
  db = await crearBase();
  [ana, eva, vera, beto] = await Promise.all(["ana@a.test", "eva@a.test", "vera@a.test", "beto@b.test"].map((c) => crearUsuario(db, c)));
  org = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, org, eva, "employee");
  await sumarMiembro(db, org, vera, "viewer");
  prod = await crearProducto(db, ana, org, { name: "Cemento", stock: 1000, cost: 27, price: 30 });
  cli = (await como(db, ana, "insert into public.customers (org_id, name) values ($1, 'Maestro') returning id", [org]))[0].id as string;
});

describe("permisos del empleado", () => {
  it("no ve costos ni ganancia por ningún camino, salvo que la empresa lo permita", async () => {
    await vender(ana, [cemento(30)], total(30));
    for (const t of ["products", "stock_movements", "sale_items"]) for (const u of [ana, eva]) {
      await expect(como(db, u, `select ${t === "products" ? "cost" : "unit_cost"} from public.${t}`)).rejects.toThrow(/permission denied/);
      await expect(como(db, u, `select * from public.${t}`)).rejects.toThrow(/permission denied/);
    }
    const ve = async (u: string) => {
      const [p] = await como(db, u, "select cost::float c from public.product_list where id = $1", [prod]);
      const [m] = await como(db, u, "select unit_cost::float c from public.movement_log where org_id = $1 and type = 'initial'", [org]);
      const [s] = await como(db, u, "select stock_cost is not null c, stock_price > 0 p from public.inventory_summary($1)", [org]);
      const [r] = await como(db, u, "select public.sales_report($1, '2000-01-01', '2099-01-01') r", [org]);
      const rep = r.r as { margin: object | null; totals: object[] };
      expect([s.p, rep.totals.length]).toEqual([true, 1]);
      return [p.c, m.c, s.c, rep.margin !== null];
    };
    expect(await ve(ana)).toEqual([27, 27, true, true]);
    for (const u of [eva, vera]) expect(await ve(u)).toEqual([null, null, false, false]);
    // Las vistas no dejan ver nada de otra empresa, tampoco filtrando por costo.
    expect(await como(db, beto, "select 1 from public.product_list where org_id = $1 or cost > 0", [org])).toEqual([]);
    await ajustar(true, 10);
    expect(await ve(eva)).toEqual([27, 27, true, true]);
    await ajustar(false, 10);
  });

  it("su tope cuenta tanto el descuento como el precio rebajado a mano", async () => {
    await vender(eva, [cemento(30, 10)], total(27));
    await vender(eva, [cemento(27)], total(27));
    await vender(eva, [cemento(35)], total(35));
    for (const l of [cemento(30, 11), cemento(26.9), cemento(28, 5), cemento(0), { description: "Flete", quantity: 1, unit_price: 50, discount: 20 }])
      await expect(vender(eva, [l], l.unit_price ? total(+(l.unit_price * (1 - (l.discount ?? 0) / 100)).toFixed(2)) : []), JSON.stringify(l)).rejects.toThrow("descuento_excedido");
    await vender(ana, [cemento(30, 100)], []); // el dueño sí
    await ajustar(false, null);
    await vender(eva, [cemento(30, 50)], total(15));
    await ajustar(false, 10);
    expect((await como(db, eva, "update public.organizations set employee_max_discount = 100 where id = $1 returning id", [org]))).toEqual([]);
  });

  it("no cambia costo ni precio de lista, pero sí el resto de la ficha", async () => {
    await expect(como(db, eva, "update public.products set price = 1 where id = $1", [prod])).rejects.toThrow("precio_solo_admin");
    await expect(como(db, eva, "update public.products set cost = 1 where id = $1", [prod])).rejects.toThrow("costo_solo_admin");
    await expect(como(db, eva, "select public.record_movement($1, $2, 'in', 1, 5)", [org, prod])).rejects.toThrow("costo_solo_admin");
    expect(await como(db, eva, "update public.products set name = 'Cemento Sol', cost = cost, price = price where id = $1 returning id", [prod]).catch((e) => String(e))).toMatch(/permission denied/);
    expect(await como(db, eva, "update public.products set name = 'Cemento Sol' where id = $1 returning id", [prod])).toHaveLength(1);
    await como(db, eva, "select public.record_movement($1, $2, 'in', 1)", [org, prod]);
  });

  it("no emite una cotización por debajo del tope, y vende al precio de la que emitió un administrador", async () => {
    const [{ id }] = await como(db, eva, "select public.save_quote($1, null, $2::jsonb, $3::jsonb) id", [org, JSON.stringify({ customer_id: cli, currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, valid_until: "2099-01-01" }), JSON.stringify([cemento(20)])]);
    const pasar = (u: string, e: string) => como(db, u, "select public.set_quote_status($1, $2, $3)", [org, id, e]);
    await expect(pasar(eva, "sent")).rejects.toThrow("cotizacion_sin_autorizar");
    await pasar(ana, "sent");
    await pasar(eva, "accepted");
    await expect(vender(eva, [cemento(19)], total(19), { quote_id: id })).rejects.toThrow("descuento_excedido");
    await vender(eva, [cemento(20)], total(20), { quote_id: id });
  });
});

describe("abono a la cuenta", () => {
  const fiar = async (n: number, vence: string, moneda = "PEN") => (await como(db, ana, "select public.create_receivable($1, $2, $3::jsonb) id", [org, randomUUID(), JSON.stringify({ customer_id: cli, currency: moneda, amount: n, concept: "Saldo", due_on: vence })]))[0].id as string;
  const abonar = (n: number, clave: string = randomUUID(), u = ana, o = org, c = cli) => como(db, u, `select public.record_customer_payment($1, $2, $3, 'PEN', $4, 'transfer', 'OP-1', ${HOY}) n`, [o, c, clave, n]).then((r) => r[0].n);
  const saldos = async (ids: string[]) => Promise.all(ids.map(async (id) => (await como(db, ana, "select balance::float b from public.receivable_list where id = $1", [id]))[0].b));

  it("paga primero lo que vence antes, no toca otra moneda y no se duplica al reintentar", async () => {
    const [tarde, pronto, dolares] = [await fiar(100, "2099-03-01"), await fiar(80, "2099-01-01"), await fiar(50, "2099-01-01", "USD")];
    const clave = randomUUID();
    expect(await abonar(120, clave)).toBe(2);
    expect(await saldos([pronto, tarde, dolares])).toEqual([0, 60, 50]);
    expect(await abonar(120, clave)).toBe(2);
    expect(await saldos([pronto, tarde, dolares])).toEqual([0, 60, 50]);
    await expect(abonar(60.01)).rejects.toThrow("abono_excede");
    expect(await saldos([tarde])).toEqual([60]); // todo o nada
    expect(await abonar(60)).toBe(1);
    await expect(abonar(1)).rejects.toThrow("abono_excede");
    await expect(abonar(0)).rejects.toThrow("cantidad_invalida");
  });
  it("respeta empresa y rol", async () => {
    await expect(abonar(1, randomUUID(), vera)).rejects.toThrow("sin_permiso");
    await expect(abonar(1, randomUUID(), beto)).rejects.toThrow("sin_permiso");
    await expect(abonar(1, randomUUID(), beto, orgB)).rejects.toThrow("cliente_invalido");
  });
});

describe("caja", () => {
  type Totales = { opening: number; sales: number; collections: number; refunds: number; ins: number; outs: number; expected: number; other: object[] };
  type Estado = { session: { id: string; totals: Totales | null; movements: { reason: string }[] } | null; last_counted: number | null };
  const estado = async (u = ana, o = org) => (await como(db, u, "select public.cash_status($1) r", [o]))[0].r as Estado;
  const mover = (tipo: string, n: number, motivo: string, u = eva, clave: string = randomUUID()) => como(db, u, "select public.add_cash_movement($1, $2, $3, $4, $5)", [org, clave, tipo, n, motivo]);
  const cerrar = (id: string, n: number, u = eva, o = org) => como(db, u, "select public.close_cash($1, $2, $3, 'Cierre')", [o, id, n]);

  it("suma solo el efectivo de su turno, resta lo devuelto y no cuenta otra moneda", async () => {
    await expect(mover("out", 5, "Pasajes")).rejects.toThrow("caja_cerrada");
    const previa = await vender(ana, [cemento(30)], total(30)); // con la caja cerrada: no entra
    const id = (await como(db, eva, "select public.open_cash($1, 100) id", [org]))[0].id as string;
    await expect(como(db, ana, "select public.open_cash($1, 1)", [org])).rejects.toThrow("caja_ya_abierta");
    const anulada = await vender(eva, [cemento(30)], total(30));
    await vender(eva, [cemento(30)], [{ method: "cash", amount: 10 }, { method: "wallet", amount: 20 }]);
    await vender(ana, [{ description: "Taladro", quantity: 1, unit_price: 40 }], total(40), { currency: "USD" });
    await como(db, ana, "select public.void_sale($1, $2, 'Error de precio')", [org, anulada]);
    const [{ d }] = await como(db, ana, "select public.create_receivable($1, $2, $3::jsonb) d", [org, randomUUID(), JSON.stringify({ customer_id: cli, currency: "PEN", amount: 90, concept: "Fiado", issued_on: "2020-01-01", due_on: "2020-02-01" })]);
    const abono = (n: number, fecha: string) => como(db, eva, `select public.record_receivable_payment($1, $2, $3, $4, 'cash', null, ${fecha})`, [org, d, randomUUID(), n]);
    await abono(25, HOY);
    await abono(5, "'2020-01-15'"); // de otro día: no entró hoy
    const clave = randomUUID();
    await mover("out", 12.5, "Pasajes", eva, clave);
    await mover("out", 12.5, "Pasajes", eva, clave);
    await mover("in", 50, "Sencillo");
    await expect(mover("out", -1, "Negativo")).rejects.toThrow("importe_invalido");
    await expect(mover("out", 1, "x")).rejects.toThrow("falta_motivo");

    const e = await estado();
    expect(e.session!.totals).toEqual({ opening: 100, sales: 40, collections: 25, refunds: 30, ins: 50, outs: 12.5, expected: 172.5, other: [{ currency: "USD", total: 40 }] });
    // El empleado cuenta a ciegas, y no puede averiguarlo por la tabla.
    expect((await estado(eva)).session).toMatchObject({ id, totals: null });
    expect((await estado(eva)).session!.movements).toHaveLength(2);
    for (const t of ["cash_sessions", "cash_movements"]) await expect(como(db, ana, `select 1 from public.${t}`)).rejects.toThrow(/permission denied/);
    expect(await estado(beto)).toBeNull();

    await expect(cerrar(id, 170, vera)).rejects.toThrow("sin_permiso");
    await expect(cerrar(id, 170, beto, orgB)).rejects.toThrow("no_encontrado");
    await cerrar(id, 170);
    await expect(cerrar(id, 172.5)).rejects.toThrow("caja_cerrada");
    expect(await estado(eva)).toMatchObject({ session: null, last_counted: 170 });

    // Lo que pasa después no cambia un cierre.
    await como(db, ana, "select public.void_sale($1, $2, 'Devolución')", [org, previa]);
    await vender(ana, [cemento(30)], total(30));
    const historial = async (u: string) => (await como(db, u, "select public.cash_history($1) r", [org]))[0].r as (Totales & { counted: number })[];
    expect(await historial(ana)).toMatchObject([{ expected: 172.5, counted: 170, sales: 40 }]);
    for (const u of [eva, vera, beto]) expect(await historial(u)).toEqual([]);
  });

  it("anular en otro turno saca el dinero de la caja de ese turno", async () => {
    const abrir = () => como(db, ana, "select public.open_cash($1, 0) id", [org]).then((r) => r[0].id as string);
    const una = await abrir();
    const venta = await vender(ana, [cemento(30)], total(30));
    await cerrar(una, 30, ana);
    await abrir();
    await como(db, ana, "select public.void_sale($1, $2, 'Devolvió')", [org, venta]);
    expect((await estado()).session!.totals).toMatchObject({ sales: 0, refunds: 30, expected: -30 });
  });
});

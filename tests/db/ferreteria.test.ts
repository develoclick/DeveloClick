import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { precioDe } from "@/lib/precios";
import { valorDevuelto } from "@/modulos/ventas/devuelto";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro, type Fila } from "./ayuda";

let db: PGlite, ana: string, eva: string, vero: string, beto: string, org: string, otra: string;
beforeAll(async () => {
  db = await crearBase();
  [ana, eva, vero, beto] = await Promise.all(["ana", "eva", "vero", "beto"].map((n) => crearUsuario(db, `${n}@a.test`)));
  org = await crearEmpresa(db, ana, "Ferretería");
  otra = await crearEmpresa(db, beto, "Otra");
  await sumarMiembro(db, org, eva, "employee");
  await sumarMiembro(db, org, vero, "viewer");
});

const uno = async (sql: string, p: unknown[] = []) => (await db.query<Fila>(sql, p)).rows[0];
const n = (x: unknown) => Number(x);
const stock = async (id: string) => n((await uno("select stock from public.products where id = $1", [id])).stock);
const costo = async (id: string) => n((await uno("select cost from public.products where id = $1", [id])).cost);
const cliente = async (nombre: string, mayor = false) => (await uno("insert into public.customers (org_id, name, wholesale) values ($1, $2, $3) returning id", [org, nombre, mayor])).id as string;
const presentar = (p: string, unidades: object[], mayor: number | null = null, desde: number | null = null, quien = ana) =>
  como(db, quien, "select public.save_product_units($1, $2, $3, $4, $5::jsonb)", [org, p, mayor, desde, JSON.stringify(unidades)]);
let sku = 0;
const clavo = async (o: object = {}) => crearProducto(db, ana, org, { name: `Clavo ${++sku}`, sku: `CL-${sku}`, unit: "kilo", cost: 4, price: 8, stock: 100, ...o });

type Linea = { p?: string; unidad?: string; q: number; precio: number; desc?: number; nombre?: string };
async function vender(lineas: Linea[], o: { cliente?: string; paga?: number; metodo?: string; quien?: string; incluido?: boolean; cotizacion?: string } = {}) {
  const suma = lineas.reduce((t, l) => t + Math.round(l.q * l.precio * (100 - (l.desc ?? 0))) / 100, 0);
  const total = o.incluido === false ? Math.round(suma * 118) / 100 : Math.round(suma * 100) / 100;
  const paga = o.paga ?? total;
  const r = await como(db, o.quien ?? ana, "select public.register_sale($1, gen_random_uuid(), $2::jsonb, $3::jsonb, $4::jsonb) id", [org,
    JSON.stringify({ customer_id: o.cliente ?? null, quote_id: o.cotizacion ?? null, currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: o.incluido ?? true, due_on: "2099-01-01" }),
    JSON.stringify(lineas.map((l) => ({ product_id: l.p ?? null, description: l.nombre ?? "Algo", unit: l.unidad ?? "kilo", quantity: l.q, unit_price: l.precio, discount: l.desc ?? 0 }))),
    JSON.stringify(paga > 0 ? [{ method: o.metodo ?? "cash", amount: paga }] : [])]);
  return r[0].id as string;
}
const items = async (v: string) => (await db.query<{ id: number }>("select id from public.sale_items where sale_id = $1 order by position", [v])).rows.map((x) => x.id);
const devolver = async (v: string, xs: [number, number, boolean?][], o: { metodo?: string | null; quien?: string; clave?: string; motivo?: string } = {}) =>
  (await como(db, o.quien ?? ana, "select public.register_return($1, $2, coalesce($3::uuid, gen_random_uuid()), $4::jsonb, $5, null, $6) id",
    [org, v, o.clave ?? null, JSON.stringify(xs.map(([item, quantity, restock = true]) => ({ item, quantity, restock }))), o.metodo === undefined ? "cash" : o.metodo, o.motivo ?? "No le quedó"]))[0].id as string;
const reporte = async () => (await como(db, ana, "select public.sales_report($1, '2000-01-01', '2100-01-01') r", [org]))[0].r as { totals: Fila[]; products: Fila[]; methods: Fila[]; margin: Fila };

describe("presentaciones", () => {
  it("vender una caja descuenta lo que contiene, y anular lo devuelve", async () => {
    const p = await clavo();
    await presentar(p, [{ name: "caja", factor: 25, price: 180 }]);
    const v = await vender([{ p, unidad: "Caja", q: 2, precio: 180 }, { p, q: 1.5, precio: 8 }]);
    expect(await stock(p)).toBe(48.5);
    const l = (await db.query<Fila>("select factor, unit_cost from public.sale_items where sale_id = $1 order by position", [v])).rows;
    expect(l.map((x) => [n(x.factor), n(x.unit_cost)])).toEqual([[25, 100], [1, 4]]);
    await como(db, ana, "select public.void_sale($1, $2, 'Error')", [org, v]);
    expect(await stock(p)).toBe(100);
    expect(n((await uno("select unit_cost from public.stock_movements where product_id = $1 order by id desc limit 1", [p])).unit_cost)).toBe(4);
  });

  it("no vende más de lo que hay, contando las cajas", async () => {
    const p = await clavo();
    await presentar(p, [{ name: "caja", factor: 25, price: 180 }]);
    await expect(vender([{ p, unidad: "caja", q: 4, precio: 180 }, { p, q: 1, precio: 8 }])).rejects.toThrow("stock_insuficiente");
    expect(await stock(p)).toBe(100);
  });

  it("una presentación que ya no existe se rechaza; nunca cuenta como una unidad", async () => {
    const p = await clavo();
    await presentar(p, [{ name: "caja", factor: 25, price: 180 }]);
    await presentar(p, []);
    await expect(vender([{ p, unidad: "caja", q: 1, precio: 180 }])).rejects.toThrow("presentacion_invalida");
    // Volver a crearla con otro contenido vale desde ese momento.
    await presentar(p, [{ name: "Caja", factor: 20, price: 150 }]);
    await vender([{ p, unidad: "caja", q: 1, precio: 150 }]);
    expect(await stock(p)).toBe(80);
  });

  it("sin presentaciones la unidad sigue siendo texto libre", async () => {
    const p = await clavo();
    await vender([{ p, unidad: "kg", q: 3, precio: 8 }]);
    expect(await stock(p)).toBe(97);
  });

  it("rechaza nombres repetidos, contenidos imposibles y a quien no puede", async () => {
    const p = await clavo();
    await expect(presentar(p, [{ name: "Kilo", factor: 2, price: 1 }])).rejects.toThrow("presentacion_repetida");
    await expect(presentar(p, [{ name: "caja", factor: 2, price: 1 }, { name: "CAJA", factor: 3, price: 1 }])).rejects.toThrow("presentacion_repetida");
    await expect(presentar(p, [{ name: "caja", factor: 1, price: 1 }])).rejects.toThrow(/check/);
    await expect(presentar(p, [], 7, 10, eva)).rejects.toThrow("precio_solo_admin");
    await expect(presentar(p, [], 7, 10, vero)).rejects.toThrow("sin_permiso");
    await expect(presentar(p, [], 7, 10, beto)).rejects.toThrow("sin_permiso");
    await presentar(p, [{ name: "caja", factor: 25, price: 180 }]);
    await expect(como(db, ana, "update public.products set unit = 'Caja' where id = $1", [p])).rejects.toThrow("presentacion_repetida");
  });

  it("el producto de otra empresa no se toca ni se lee", async () => {
    const p = await clavo();
    await expect(como(db, beto, "select public.save_product_units($1, $2, 1, null, '[]')", [otra, p])).rejects.toThrow("no_encontrado");
    await expect(como(db, ana, "select 1 from public.product_units")).rejects.toThrow(/permission denied/);
    expect(await como(db, beto, "select units from public.product_list where id = $1", [p])).toEqual([]);
  });

  it("el reporte suma las cajas en la unidad del stock", async () => {
    const p = await crearProducto(db, ana, org, { name: "Arena reporte", unit: "kilo", cost: 1, price: 2, stock: 500 });
    await presentar(p, [{ name: "bolsa", factor: 40, price: 70 }]);
    await vender([{ p, unidad: "bolsa", q: 2, precio: 70, nombre: "Arena reporte" }, { p, q: 5, precio: 2, nombre: "Arena reporte" }]);
    const x = (await reporte()).products.find((y) => y.name === "Arena reporte")!;
    expect([n(x.quantity), x.unit, n(x.total)]).toEqual([85, "kilo", 150]);
  });
});

describe("precio por mayor", () => {
  it("la pantalla y la base calculan el mismo precio", async () => {
    const p = await clavo({ price: 8.35 });
    const presentaciones = [{ name: "caja", factor: 25, price: 180 }, { name: "bolsa", factor: 2.5, price: 21 }];
    const maestro = await cliente("Maestro cálculo", true), comun = await cliente("Común cálculo");
    for (const [mayor, desde] of [[7.1234, 50], [7.5, null], [null, null], [6, 0.5]] as const) {
      await presentar(p, presentaciones, mayor, desde);
      for (const unidad of ["kilo", "caja", "BOLSA"]) for (const q of [0.25, 1, 2, 19.999, 20, 50]) for (const [c, m] of [[maestro, true], [comun, false], [null, false]] as const) {
        const enBase = n((await uno("select private.list_price($1, $2, $3, $4, $5) x", [org, p, unidad, q, c])).x);
        const t = { base: "kilo", precio: 8.35, mayor, desde, presentaciones: presentaciones.map((x) => ({ nombre: x.name, factor: x.factor, precio: x.price })) };
        expect(precioDe(t, unidad, q, m).precio, `${unidad} ${q} ${m} ${mayor}`).toBe(enBase);
      }
    }
  });

  it("el tope del empleado parte del precio que toca, no del normal", async () => {
    const p = await clavo({ price: 10 }), maestro = await cliente("Maestro Rojas", true), comun = await cliente("Cliente común");
    await presentar(p, [{ name: "caja", factor: 25, price: 200 }], 7, 50);
    // 7 × 0.9 = 6.30 es lo mínimo con precio por mayor; 9 sin él.
    await vender([{ p, q: 1, precio: 6.3 }], { cliente: maestro, quien: eva });
    await expect(vender([{ p, q: 1, precio: 7 }], { cliente: comun, quien: eva })).rejects.toThrow("descuento_excedido");
    await vender([{ p, q: 50, precio: 7 }], { cliente: comun, quien: eva });
    // Una caja al precio de un kilo no pasa por vender en otra presentación.
    await db.query("update public.products set stock = 1000 where id = $1", [p]);
    await expect(vender([{ p, unidad: "caja", q: 1, precio: 10 }], { quien: eva })).rejects.toThrow("descuento_excedido");
    await vender([{ p, unidad: "caja", q: 1, precio: 180 }], { quien: eva });
  });

  it("un precio aprobado en la cotización vale solo en su presentación", async () => {
    const p = await clavo({ price: 10 }), c = await cliente("Obra Norte");
    await presentar(p, [{ name: "caja", factor: 25, price: 200 }]);
    const q = (await como(db, ana, "select public.save_quote($1, null, $2::jsonb, $3::jsonb) id", [org,
      JSON.stringify({ customer_id: c, currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true, valid_until: "2099-01-01" }),
      JSON.stringify([{ product_id: p, description: "Clavo", unit: "kilo", quantity: 3, unit_price: 5 }])]))[0].id as string;
    for (const e of ["sent", "accepted"]) await como(db, ana, "select public.set_quote_status($1, $2, $3)", [org, q, e]);
    await expect(vender([{ p, unidad: "caja", q: 1, precio: 5 }], { cliente: c, quien: eva, cotizacion: q })).rejects.toThrow("descuento_excedido");
    await vender([{ p, q: 3, precio: 5 }], { cliente: c, quien: eva, cotizacion: q });
  });

  it("solo quien no tiene tope marca a un cliente como mayorista", async () => {
    const c = await cliente("Pretendiente");
    await expect(como(db, eva, "update public.customers set wholesale = true where id = $1", [c])).rejects.toThrow("mayorista_solo_admin");
    await expect(como(db, eva, "insert into public.customers (org_id, name, wholesale) values ($1, 'Primo', true)", [org])).rejects.toThrow("mayorista_solo_admin");
    await como(db, eva, "update public.customers set name = 'Pretendiente 2', wholesale = false where id = $1", [c]);
    await como(db, ana, "update public.customers set wholesale = true where id = $1", [c]);
  });

  it("se puede importar con la lista de productos", async () => {
    const p = await clavo({ wholesale_price: 7.5, wholesale_from: 12 });
    expect((await como(db, ana, "select wholesale_price, wholesale_from, units from public.product_list where id = $1", [p]))[0]).toEqual({ wholesale_price: "7.5000", wholesale_from: "12.000", units: [] });
  });
});

describe("devoluciones", () => {
  it("devuelve una parte: stock, dinero y venta cuadran, y no se devuelve dos veces lo mismo", async () => {
    const p = await clavo();
    await presentar(p, [{ name: "caja", factor: 25, price: 180 }]);
    const v = await vender([{ p, unidad: "caja", q: 2, precio: 180 }, { q: 1, precio: 30, nombre: "Flete" }]);
    const [caja, flete] = await items(v);
    const clave = crypto.randomUUID();
    const d = await devolver(v, [[caja, 1]], { clave });
    expect(await devolver(v, [[caja, 1]], { clave })).toBe(d); // reintento
    expect(await stock(p)).toBe(75);
    const s = await uno("select returned_total, returned_tax, returned_credit from public.sales where id = $1", [v]);
    expect([n(s.returned_total), n(s.returned_tax), n(s.returned_credit)]).toEqual([180, 27.46, 0]);
    await expect(devolver(v, [[caja, 1.001]])).rejects.toThrow("devolucion_excede");
    await devolver(v, [[caja, 1], [flete, 1]]);
    expect(await stock(p)).toBe(100);
    const t = await uno("select total = returned_total and tax = returned_tax as todo from public.sales where id = $1", [v]);
    expect(t.todo).toBe(true);
  });

  it("de a poco, con céntimos que no dividen, suma exactamente el total", async () => {
    for (const incluido of [true, false]) {
      const v = await vender([{ q: 3, precio: 3.3333, desc: 7 }, { q: 7, precio: 0.99 }], { incluido });
      const [a, b] = await items(v);
      const { total: totalVenta } = await uno("select total from public.sales where id = $1", [v]);
      for (const i of [a, b, b, a, b, b, a, b, b, b]) {
        // La pantalla anuncia el mismo importe que después registra la base.
        const ls = (await db.query<Fila>("select id, quantity, returned_quantity, total, returned_total from public.sale_items where sale_id = $1", [v])).rows;
        const previsto = valorDevuelto(ls.map((l) => ({ vendida: n(l.quantity), devuelta: n(l.returned_quantity), total: n(l.total), devueltoTotal: n(l.returned_total), ahora: l.id === i ? 1 : 0 })), { tasa: 18, incluido, moneda: "PEN", totalVenta: n(totalVenta) });
        await devolver(v, [[i, 1]]);
        expect(previsto).toBe(n((await uno("select returned_total from public.sales where id = $1", [v])).returned_total));
      }
      const r = await uno("select s.total, s.returned_total, s.tax - s.returned_tax as resto, (select sum(refund) from public.sale_returns where sale_id = s.id) as entregado, (select min(total) from public.sale_returns where sale_id = s.id) as menor from public.sales s where id = $1", [v]);
      expect([n(r.returned_total), n(r.resto), n(r.entregado)]).toEqual([n(r.total), 0, n(r.total)]);
      expect(n(r.menor)).toBeGreaterThanOrEqual(0);
    }
  });

  it("primero baja la deuda y solo lo pagado sale en dinero", async () => {
    const c = await cliente("Debe algo");
    const v = await vender([{ q: 10, precio: 10 }], { cliente: c, paga: 40 });
    const [i] = await items(v);
    await devolver(v, [[i, 2]], { metodo: null });
    const deuda = () => uno("select id, amount, paid, canceled_at from public.receivables where sale_id = $1", [v]);
    expect(n((await deuda()).amount)).toBe(40);
    const hoy = (await uno("select private.org_today($1)::text d", [org])).d;
    await como(db, ana, "select public.record_receivable_payment($1, $2, gen_random_uuid(), 10, 'cash', null, $3)", [org, (await deuda()).id, hoy]);
    // Debe 30 y devuelve 50: deja de deber y se le entregan 20.
    await expect(devolver(v, [[i, 5]], { metodo: null })).rejects.toThrow("falta_metodo");
    const d = await uno("select total, refund from public.sale_returns where id = $1", [await devolver(v, [[i, 5]])]);
    expect([n(d.total), n(d.refund)]).toEqual([50, 20]);
    expect([n((await deuda()).amount), n((await deuda()).paid)]).toEqual([10, 10]);
    // Ya se entregó dinero: ese abono no se puede retirar.
    const abono = (await uno("select id from public.receivable_payments where receivable_id = $1", [(await deuda()).id])).id;
    await expect(como(db, ana, "select public.void_receivable_payment($1, $2, 'Error')", [org, abono])).rejects.toThrow("abono_con_devolucion");
    // Lo que queda, 30, ya está pagado.
    expect(n((await uno("select refund from public.sale_returns where id = $1", [await devolver(v, [[i, 3]])])).refund)).toBe(30);
  });

  it("si no pagó nada, la deuda se cierra; si se dio por perdida, no se entrega dinero", async () => {
    const c = await cliente("No pagó");
    const v = await vender([{ q: 4, precio: 5 }], { cliente: c, paga: 0 });
    await devolver(v, [[(await items(v))[0], 4]], { metodo: null });
    expect((await uno("select canceled_at from public.receivables where sale_id = $1", [v])).canceled_at).not.toBeNull();
    const w = await vender([{ q: 4, precio: 5 }], { cliente: c, paga: 5 });
    await como(db, ana, "select public.cancel_receivable($1, (select id from public.receivables where sale_id = $2), 'Incobrable')", [org, w]);
    const d = await uno("select total, refund from public.sale_returns where id = $1", [await devolver(w, [[(await items(w))[0], 4]])]);
    expect([n(d.total), n(d.refund)]).toEqual([20, 5]);
  });

  it("lo dañado no vuelve al stock y sigue contando como costo", async () => {
    const p = await clavo();
    const antes = (await reporte()).margin;
    const v = await vender([{ p, q: 10, precio: 11.8 }]);
    const [i] = await items(v);
    await devolver(v, [[i, 4, false], ]);
    await devolver(v, [[i, 1, true]]);
    expect(await stock(p)).toBe(91);
    const despues = (await reporte()).margin;
    expect(n(despues.net) - n(antes.net)).toBeCloseTo(50, 2); // cinco a 10 sin impuesto
    expect(n(despues.cost) - n(antes.cost)).toBeCloseTo(36, 2); // nueve a 4
  });

  it("la caja descuenta lo entregado y el reporte queda neto", async () => {
    const s = (await como(db, ana, "select public.open_cash($1, 100) id", [org]))[0].id;
    const antes = await reporte();
    const v = await vender([{ q: 2, precio: 50 }]);
    await devolver(v, [[(await items(v))[0], 1]]);
    const w = await vender([{ q: 1, precio: 20 }]);
    await devolver(w, [[(await items(w))[0], 1]], { metodo: "wallet" });
    const t = (await uno("select private.cash_totals($1) t", [s])).t as Fila;
    expect([n(t.sales), n(t.refunds), n(t.expected)]).toEqual([120, 50, 170]);
    const r = await reporte(), total = (x: typeof r) => n(x.totals[0].total);
    expect(total(r) - total(antes)).toBeCloseTo(50, 2);
    const metodo = (x: typeof r, m: string) => n(x.methods.find((y) => y.method === m)?.total ?? 0);
    expect(metodo(r, "wallet") - metodo(antes, "wallet")).toBeCloseTo(-20, 2);
    await como(db, ana, "select public.close_cash($1, $2, 170, null)", [org, s]);
  });

  it("bloquea lo que ya no cuadraría: anular, facturar o una nota por el total", async () => {
    const v = await vender([{ q: 2, precio: 50 }]);
    const [i] = await items(v);
    const doc = async (tipo: number, numero: number, ref: unknown = null) => (await db.query<Fila>(`insert into public.electronic_documents (org_id, sale_id, ref_id, type, series, number, is_demo, issued_on, currency, total) values ($1, $2, $5, $3, 'BBB1', $4, true, current_date, 'PEN', 100) returning id`, [org, v, tipo, numero, ref])).rows[0].id;
    const boleta = await doc(2, 1);
    await devolver(v, [[i, 1]]);
    await expect(como(db, ana, "select public.void_sale($1, $2, 'Error')", [org, v])).rejects.toThrow("venta_con_devoluciones");
    await expect(doc(2, 2)).rejects.toThrow("comprobante_con_devolucion");
    await expect(doc(3, 1, boleta)).rejects.toThrow("nota_parcial");
    await devolver(v, [[i, 1]]);
    await expect(doc(3, 1, boleta)).resolves.toBeTruthy();
  });

  it("solo un administrador, con motivo, sobre su venta vigente", async () => {
    const v = await vender([{ q: 2, precio: 50 }]), w = await vender([{ q: 1, precio: 1 }]);
    const [i] = await items(v), [ajeno] = await items(w);
    await expect(devolver(v, [[i, 1]], { quien: eva })).rejects.toThrow("sin_permiso");
    await expect(devolver(v, [[i, 1]], { quien: beto })).rejects.toThrow("sin_permiso");
    await expect(devolver(v, [[i, 1]], { motivo: " " })).rejects.toThrow("falta_motivo");
    await expect(devolver(v, [[ajeno, 1]])).rejects.toThrow("no_encontrado");
    await expect(devolver(v, [])).rejects.toThrow("devolucion_vacia");
    await expect(devolver(v, [[i, 0]])).rejects.toThrow("cantidad_invalida");
    await expect(devolver(v, [[i, 1], [i, 1]])).rejects.toThrow("cantidad_invalida");
    await como(db, ana, "select public.void_sale($1, $2, 'Error')", [org, v]);
    await expect(devolver(v, [[i, 1]])).rejects.toThrow("venta_anulada");
    await expect(como(db, ana, "delete from public.sale_returns")).rejects.toThrow(/permission denied/);
    for (const t of ["sale_returns", "sale_return_items"]) {
      expect((await como(db, ana, `select id from public.${t}`)).length).toBeGreaterThan(0);
      expect(await como(db, beto, `select id from public.${t}`)).toHaveLength(0); // otra empresa
    }
  });
});

type Compra = { p?: string; nuevo?: object; unidad?: string; q: number; precio: number; venta?: number };
const comprar = async (lineas: Compra[], o: Fila = {}, quien = ana, clave: string | null = null) => {
  const datos = { supplier: null, tax_rate: 18, tax_included: true, method: "transfer", ...o };
  const suma = Math.round(lineas.reduce((t, l) => t + Math.round(l.q * l.precio * 100), 0)) / 100;
  if (!("paid" in datos)) (datos as Fila).paid = datos.tax_included ? suma : Math.round(suma * (100 + datos.tax_rate)) / 100;
  return (await como(db, quien, "select public.register_purchase($1, coalesce($2::uuid, gen_random_uuid()), $3::jsonb, $4::jsonb) id", [org, clave, JSON.stringify(datos),
    JSON.stringify(lineas.map((l) => ({ product_id: l.p ?? null, product: l.nuevo ?? null, unit: l.unidad ?? "kilo", quantity: l.q, unit_price: l.precio, new_price: l.venta ?? null })))]))[0].id as string;
};
const compra = (id: string) => uno("select * from public.purchases where id = $1", [id]);
const proveedor = async (nombre: string) => (await como(db, ana, "insert into public.suppliers (org_id, name) values ($1, $2) returning id", [org, nombre]))[0].id as string;

describe("compras", () => {
  it("sube el stock, deja el costo sin IGV y cambia el precio si se pide", async () => {
    const p = await clavo();
    await presentar(p, [{ name: "caja", factor: 25, price: 180 }]);
    const clave = crypto.randomUUID(), lineas = [{ p, unidad: "caja", q: 2, precio: 147.5, venta: 9 }];
    const id = await comprar(lineas, {}, ana, clave);
    expect(await comprar(lineas, {}, ana, clave)).toBe(id);
    expect(await stock(p)).toBe(150);
    expect(await costo(p)).toBe(5); // 147.50 / 1.18 / 25
    expect(n((await uno("select price from public.products where id = $1", [p])).price)).toBe(9);
    const c = await compra(id);
    expect([c.code, n(c.subtotal), n(c.tax), n(c.total), n(c.paid)]).toEqual(["C-000001", 250, 45, 295, 295]);
  });

  it("sin impuesto que recuperar, todo lo pagado es costo", async () => {
    const p = await clavo();
    await comprar([{ p, q: 10, precio: 5.9 }], { tax_rate: 0 });
    expect(await costo(p)).toBe(5.9);
    await comprar([{ p, q: 10, precio: 5 }], { tax_included: false });
    expect(await costo(p)).toBe(5);
  });

  it("las unidades de regalo abaratan el costo y no lo dejan en cero", async () => {
    const p = await clavo(), soloRegalo = await clavo();
    await comprar([{ p, q: 10, precio: 6 }, { p, q: 2, precio: 0 }, { p: soloRegalo, q: 3, precio: 0 }], { tax_rate: 0 });
    expect(await costo(p)).toBe(5);
    expect(await costo(soloRegalo)).toBe(4);
    expect(await stock(soloRegalo)).toBe(103);
  });

  it("crea productos nuevos sin pasarse del plan", async () => {
    const id = await comprar([{ nuevo: { name: "Taladro nuevo", sku: "TAL-1" }, unidad: "unidad", q: 3, precio: 118, venta: 200 }]);
    const p = await uno("select p.* from public.products p join public.purchase_items i on i.product_id = p.id where i.purchase_id = $1", [id]);
    expect([p.name, n(p.stock), n(p.cost), n(p.price), p.unit]).toEqual(["Taladro nuevo", 3, 100, 200, "unidad"]);
    await expect(comprar([{ nuevo: { name: "Otro", sku: "tal-1" }, q: 1, precio: 1 }])).rejects.toThrow("codigo_repetido");
    const max = n((await uno("select private.max_products($1) m", [org])).m), hay = n((await uno("select count(*) c from public.products where org_id = $1 and archived_at is null", [org])).c);
    await db.query("insert into public.products (org_id, name, archived_at) select $1, 'relleno', null from generate_series(1, $2)", [org, max - hay]);
    await expect(comprar([{ nuevo: { name: "Uno más" }, q: 1, precio: 1 }])).rejects.toThrow("limite_productos");
    await db.query("delete from public.products where org_id = $1 and name = 'relleno'", [org]);
  });

  it("al crédito exige proveedor y fecha; se paga por partes y no de más", async () => {
    const p = await clavo(), s = await proveedor("Aceros del Sur");
    await expect(comprar([{ p, q: 10, precio: 10 }], { paid: 0, due_on: "2099-01-01" })).rejects.toThrow("deuda_sin_proveedor");
    await expect(comprar([{ p, q: 10, precio: 10 }], { paid: 0, supplier_id: s })).rejects.toThrow("vencimiento_invalido");
    const id = await comprar([{ p, q: 10, precio: 10 }], { paid: 30, supplier_id: s, due_on: "2099-01-01" });
    const hoy = (await uno("select private.org_today($1)::text d", [org])).d;
    const pagar = (importe: number, clave = crypto.randomUUID() as string, caja = false, quien = ana) =>
      como(db, quien, "select public.pay_purchase($1, $2, $3, $4, 'cash', null, $5, $6)", [org, id, clave, importe, hoy, caja]);
    const clave = crypto.randomUUID();
    await pagar(20, clave); await pagar(20, clave);
    expect(n((await compra(id)).paid)).toBe(50);
    await expect(pagar(50.01)).rejects.toThrow("pago_compra_excede");
    await expect(pagar(10, undefined, true)).rejects.toThrow("caja_sin_abrir");
    const r = (await como(db, ana, "select * from public.purchases_summary($1, $2)", [org, s]))[0];
    expect([n(r.purchases), n(r.pending), n(r.overdue)]).toEqual([1, 50, 0]);
    const pago = (await uno("select id from public.purchase_payments where purchase_id = $1 and amount = 20", [id])).id;
    await como(db, ana, "select public.void_purchase_payment($1, $2, 'Se repitió')", [org, pago]);
    expect(n((await compra(id)).paid)).toBe(30);
    await expect(como(db, ana, "select public.void_purchase_payment($1, $2, 'Otra vez')", [org, pago])).rejects.toThrow("estado_invalido");
  });

  it("pagar con la caja deja la salida, y anular la compra la devuelve", async () => {
    const p = await clavo();
    const s = (await como(db, ana, "select public.open_cash($1, 500) id", [org]))[0].id;
    const esperado = async () => n(((await uno("select private.cash_totals($1) t", [s])).t as Fila).expected);
    const id = await comprar([{ p, q: 10, precio: 11.8 }], { method: "cash", from_cash: true });
    expect(await esperado()).toBe(382);
    expect(await costo(p)).toBe(10);
    await como(db, ana, "select public.void_purchase($1, $2, 'Registrada dos veces')", [org, id]);
    expect(await esperado()).toBe(500);
    expect([await stock(p), await costo(p)]).toEqual([100, 4]);
    expect([(await compra(id)).status, n((await compra(id)).paid)]).toEqual(["voided", 0]);
    await expect(como(db, ana, "select public.void_purchase($1, $2, 'Otra vez')", [org, id])).rejects.toThrow("compra_anulada");
    await como(db, ana, "select public.close_cash($1, $2, 500, null)", [org, s]);
  });

  it("no se anula si ya se vendió, y respeta un costo cambiado después", async () => {
    const p = await clavo({ stock: 0 });
    const id = await comprar([{ p, q: 10, precio: 5.9 }]);
    await vender([{ p, q: 1, precio: 8 }]);
    await expect(como(db, ana, "select public.void_purchase($1, $2, 'Error')", [org, id])).rejects.toThrow("compra_ya_vendida");
    await como(db, ana, "select public.record_movement($1, $2, 'in', 1, 6)", [org, p]);
    await como(db, ana, "select public.void_purchase($1, $2, 'Error')", [org, id]);
    expect([await stock(p), await costo(p)]).toEqual([0, 6]);
  });

  it("no la ve ni la toca quien no puede ver costos, ni otra empresa", async () => {
    const p = await clavo();
    const id = await comprar([{ p, q: 1, precio: 5 }]);
    for (const t of ["purchases", "purchase_list", "purchase_items", "purchase_payments", "suppliers"]) for (const x of [eva, vero, beto]) expect(await como(db, x, `select 1 from public.${t}`), t).toEqual([]);
    for (const x of [eva, vero, beto]) {
      await expect(comprar([{ p, q: 1, precio: 5 }], {}, x)).rejects.toThrow("sin_permiso");
      await expect(como(db, x, "select public.void_purchase($1, $2, 'Error')", [org, id])).rejects.toThrow("sin_permiso");
    }
    await db.query("update public.organizations set employee_sees_costs = true where id = $1", [org]);
    await comprar([{ p, q: 1, precio: 5 }], {}, eva);
    await expect(comprar([{ p, q: 1, precio: 5, venta: 1 }], {}, eva)).rejects.toThrow("precio_solo_admin");
    await expect(como(db, eva, "select public.void_purchase($1, $2, 'Error')", [org, id])).rejects.toThrow("sin_permiso");
    await expect(comprar([{ p, q: 1, precio: 5 }], {}, vero)).rejects.toThrow("sin_permiso");
    await db.query("update public.organizations set employee_sees_costs = false where id = $1", [org]);
  });

  it("una empresa no usa proveedores ni productos de otra", async () => {
    const s = await proveedor("Solo mío"), p = await clavo();
    const datos = (o: object) => JSON.stringify({ tax_rate: 0, tax_included: true, paid: 1, method: "cash", ...o });
    await expect(como(db, beto, "select public.register_purchase($1, gen_random_uuid(), $2::jsonb, $3::jsonb)", [otra, datos({ supplier_id: s }), JSON.stringify([{ product: { name: "xx" }, unit: "u", quantity: 1, unit_price: 1 }])])).rejects.toThrow("proveedor_invalido");
    await expect(como(db, beto, "select public.register_purchase($1, gen_random_uuid(), $2::jsonb, $3::jsonb)", [otra, datos({}), JSON.stringify([{ product_id: p, unit: "kilo", quantity: 1, unit_price: 1 }])])).rejects.toThrow("no_encontrado");
  });
});

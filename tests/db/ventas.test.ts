import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { totales } from "@/lib/cotizacion";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite;
let ana: string, beto: string, eva: string, vera: string, orgA: string, orgB: string, prod: string, cli: string, cliB: string, ventaB: string, deudaB: string;
const DATOS = { currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: true };
const FUTURO = "2099-12-31";
type Items = { description: string; quantity: number; unit_price: number; discount?: number; product_id?: string; unit?: string }[];
type Pagos = { method: string; amount: number }[];

const vender = (u: string, org: string, datos: object, items: Items, pagos: Pagos, clave = randomUUID()) =>
  como(db, u, "select public.register_sale($1, $2, $3::jsonb, $4::jsonb, $5::jsonb) id", [org, clave, JSON.stringify({ ...DATOS, ...datos }), JSON.stringify(items), JSON.stringify(pagos)]).then((r) => r[0].id as string);
const cliente = (u: string, org: string, nombre: string) => como(db, u, "insert into public.customers (org_id, name) values ($1, $2) returning id", [org, nombre]).then((r) => r[0].id as string);
const stock = async () => Number((await db.query<{ stock: string }>("select stock from public.products where id = $1", [prod])).rows[0].stock);
const deuda = async (venta: string) => (await como(db, ana, "select id, balance::float, paid::float, state, days_overdue from public.receivable_list where sale_id = $1", [venta]))[0] as { id: string; balance: number; paid: number; state: string };
const abonar = (u: string, org: string, d: string, n: number, clave = randomUUID()) =>
  como(db, u, "select public.record_receivable_payment($1, $2, $3, $4, 'cash', null, (now() at time zone 'America/Lima')::date)", [org, d, clave, n]);
const cantidad = async (t: string) => Number((await db.query<{ n: string }>(`select count(*) n from public.${t}`)).rows[0].n);

beforeAll(async () => {
  db = await crearBase();
  [ana, beto, eva, vera] = await Promise.all(["ana@a.test", "beto@b.test", "eva@a.test", "vera@a.test"].map((c) => crearUsuario(db, c)));
  orgA = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  await sumarMiembro(db, orgA, eva, "employee");
  await sumarMiembro(db, orgA, vera, "viewer");
  prod = await crearProducto(db, ana, orgA, { name: "Cemento", sku: "C-1", stock: 100, cost: 20, price: 32.5 });
  cli = await cliente(ana, orgA, "Constructora A");
  cliB = await cliente(beto, orgB, "Secreto B");
  ventaB = await vender(beto, orgB, { customer_id: cliB, due_on: FUTURO }, [{ description: "Flete", quantity: 1, unit_price: 50 }], [{ method: "cash", amount: 10 }]);
  deudaB = (await db.query<{ id: string }>("select id from public.receivables where sale_id = $1", [ventaB])).rows[0].id;
  await abonar(beto, orgB, deudaB, 5);
  await como(db, beto, "select public.add_collection_note($1, $2, 'Llamar', null, null)", [orgB, deudaB]);
});

describe("aislamiento", () => {
  it.each(["sales", "sale_items", "sale_payments", "sale_list", "receivables", "receivable_payments", "receivable_notes", "receivable_list"])("%s: Ana no ve filas de otra empresa", async (t) => {
    expect((await db.query(`select 1 from public.${t} where org_id = $1`, [orgB])).rows.length).toBeGreaterThan(0);
    expect(await como(db, ana, `select 1 from public.${t} where org_id = $1`, [orgB])).toEqual([]);
  });

  it("no puede escribir en otra empresa ni usar sus registros desde la propia", async () => {
    const linea = [{ description: "x", quantity: 1, unit_price: 1 }], pago = [{ method: "cash", amount: 1 }];
    await expect(vender(ana, orgB, {}, linea, pago)).rejects.toThrow("sin_permiso");
    await expect(vender(ana, orgA, { customer_id: cliB }, linea, pago)).rejects.toThrow("cliente_invalido");
    await expect(vender(beto, orgB, {}, [{ ...linea[0], product_id: prod }], pago)).rejects.toThrow("no_encontrado");
    const pagoB = (await db.query<{ id: string }>("select id from public.receivable_payments where org_id = $1", [orgB])).rows[0].id;
    for (const [org, e] of [[orgA, "no_encontrado"], [orgB, "sin_permiso"]] as const) {
      await expect(como(db, ana, "select public.void_sale($1, $2, 'motivo')", [org, ventaB])).rejects.toThrow(e);
      await expect(abonar(ana, org, deudaB, 1)).rejects.toThrow(e);
      await expect(como(db, ana, "select public.void_receivable_payment($1, $2, 'motivo')", [org, pagoB])).rejects.toThrow(e);
      await expect(como(db, ana, "select public.add_collection_note($1, $2, 'x', null, null)", [org, deudaB])).rejects.toThrow(e);
      await expect(como(db, ana, "select public.cancel_receivable($1, $2, 'motivo')", [org, deudaB])).rejects.toThrow(e);
    }
    expect((await como(db, ana, "select public.sales_report($1, '2000-01-01', '2099-01-01') r", [orgB]))[0].r).toMatchObject({ totals: [], customers: [] });
    expect((await como(db, ana, "select public.receivables_summary($1) r", [orgB]))[0].r).toMatchObject({ total: 0, amounts: [] });
  });

  it("nadie escribe las tablas directamente", async () => {
    for (const t of ["sales", "sale_items", "sale_payments", "receivables", "receivable_payments", "receivable_notes"]) {
      await expect(como(db, ana, `delete from public.${t}`)).rejects.toThrow(/permission denied/);
      await expect(como(db, ana, `update public.${t} set org_id = org_id`)).rejects.toThrow(/permission denied/);
    }
  });

  it("solo lectura no vende ni cobra, y el empleado no anula", async () => {
    await expect(vender(vera, orgA, {}, [{ description: "x", quantity: 1, unit_price: 1 }], [{ method: "cash", amount: 1 }])).rejects.toThrow("sin_permiso");
    const v = await vender(eva, orgA, {}, [{ description: "x", quantity: 1, unit_price: 1 }], [{ method: "cash", amount: 1 }]);
    await expect(como(db, eva, "select public.void_sale($1, $2, 'motivo')", [orgA, v])).rejects.toThrow("sin_permiso");
    await expect(como(db, vera, "select public.create_receivable($1, gen_random_uuid(), '{}')", [orgA])).rejects.toThrow("sin_permiso");
  });
});

describe("vender", () => {
  it("descuenta stock, guarda el costo del momento y calcula igual que la pantalla", async () => {
    const antes = await stock();
    const lineas = [{ description: "Cemento", quantity: 3, unit_price: 32.5, discount: 7.5, product_id: prod }, { description: "Flete", quantity: 1, unit_price: 33.33 }];
    const t = totales(lineas.map((l) => ({ cantidad: l.quantity, precio: l.unit_price, descuento: l.discount ?? 0 })), 18, true, "PEN");
    const id = await vender(eva, orgA, { customer_id: cli }, lineas, [{ method: "cash", amount: 50 }, { method: "wallet", amount: +(t.total - 50).toFixed(2) }]);
    const [v] = await como(db, eva, "select total::float, tax::float, subtotal::float, credit::float, customer_name from public.sale_list where id = $1", [id]);
    expect(v).toEqual({ total: t.total, tax: t.impuesto, subtotal: t.subtotal, credit: 0, customer_name: "Constructora A" });
    expect(await stock()).toBe(antes - 3);
    await como(db, ana, "update public.products set cost = 99 where id = $1", [prod]);
    const i = (await db.query("select unit_cost::float c, moved_stock m from public.sale_items where sale_id = $1 order by position", [id])).rows;
    expect(i).toEqual([{ c: 20, m: true }, { c: null, m: false }]);
    await como(db, ana, "update public.products set cost = 20 where id = $1", [prod]);
    expect((await como(db, ana, "select note, quantity::float q from public.movement_log order by id desc limit 1"))[0]).toMatchObject({ q: -3 });
  });

  it("si falta stock no queda nada: ni venta, ni movimiento, ni cliente nuevo", async () => {
    const antes = [await cantidad("sales"), await cantidad("stock_movements"), await cantidad("customers"), await stock()];
    await expect(vender(ana, orgA, { customer: { name: "Fantasma" } }, [{ description: "a", quantity: 1, unit_price: 1, product_id: prod }, { description: "b", quantity: 1000, unit_price: 1, product_id: prod }], [{ method: "cash", amount: 1001 }])).rejects.toThrow("stock_insuficiente");
    expect([await cantidad("sales"), await cantidad("stock_movements"), await cantidad("customers"), await stock()]).toEqual(antes);
  });

  it("el mismo envío dos veces es una sola venta", async () => {
    const clave = randomUUID(), antes = await stock();
    const uno = await vender(ana, orgA, {}, [{ description: "Cemento", quantity: 2, unit_price: 10, product_id: prod }], [{ method: "cash", amount: 20 }], clave);
    expect(await vender(ana, orgA, {}, [{ description: "Cemento", quantity: 2, unit_price: 10, product_id: prod }], [{ method: "cash", amount: 20 }], clave)).toBe(uno);
    expect(await stock()).toBe(antes - 2);
  });

  it("numera sin saltos aunque una venta falle", async () => {
    const n = async (id: string) => Number((await db.query<{ number: number }>("select number from public.sales where id = $1", [id])).rows[0].number);
    const linea = [{ description: "x", quantity: 1, unit_price: 5 }];
    const a = await n(await vender(ana, orgA, {}, linea, [{ method: "cash", amount: 5 }]));
    await expect(vender(ana, orgA, {}, linea, [{ method: "cash", amount: 6 }])).rejects.toThrow("pago_excede");
    expect(await n(await vender(ana, orgA, {}, linea, [{ method: "cash", amount: 5 }]))).toBe(a + 1);
  });

  it("vender al crédito exige cliente, vencimiento y la aplicación contratada", async () => {
    const linea = [{ description: "x", quantity: 1, unit_price: 100 }];
    await expect(vender(ana, orgA, {}, linea, [])).rejects.toThrow("credito_sin_cliente");
    await expect(vender(ana, orgA, { customer_id: cli }, linea, [])).rejects.toThrow("vencimiento_invalido");
    await expect(vender(ana, orgA, { customer_id: cli, due_on: "2020-01-01" }, linea, [])).rejects.toThrow("vencimiento_invalido");
    const solo = await crearUsuario(db, "solo@s.test"), org = await crearEmpresa(db, solo, "Solo Ventas");
    await db.query("update public.subscriptions set plan_id = 'ventas', status = 'active' where org_id = $1", [org]);
    const c = await cliente(solo, org, "Cliente");
    await expect(vender(solo, org, { customer_id: c, due_on: FUTURO }, linea, [])).rejects.toThrow("credito_sin_app");
    await vender(solo, org, { customer_id: c }, linea, [{ method: "card", amount: 100 }]);
    await expect(como(db, solo, "select public.create_receivable($1, gen_random_uuid(), '{}')", [org])).rejects.toThrow("app_no_contratada");
  });

  it("convierte una cotización aceptada una sola vez, y otra vez si se anula", async () => {
    const q = (await como(db, ana, "select public.save_quote($1, null, $2::jsonb, $3::jsonb) id", [orgA, JSON.stringify({ ...DATOS, customer_id: cli, valid_until: FUTURO }), JSON.stringify([{ description: "x", unit: "u", quantity: 1, unit_price: 9 }])]))[0].id as string;
    const linea = [{ description: "x", quantity: 1, unit_price: 9 }], pago = [{ method: "cash", amount: 9 }];
    const pasar = (s: string) => como(db, ana, "select public.set_quote_status($1, $2, $3::public.quote_status)", [orgA, q, s]);
    await pasar("sent");
    await expect(vender(ana, orgA, { quote_id: q }, linea, pago)).rejects.toThrow("cotizacion_no_aceptada");
    await pasar("accepted");
    const v = await vender(ana, orgA, { quote_id: q }, linea, pago);
    await expect(vender(ana, orgA, { quote_id: q }, linea, pago)).rejects.toThrow("cotizacion_vendida");
    await como(db, ana, "select public.void_sale($1, $2, 'Se equivocó de cliente')", [orgA, v]);
    await vender(ana, orgA, { quote_id: q }, linea, pago);
  });
});

describe("anular", () => {
  it("devuelve el stock una vez, cierra la deuda y conserva la venta", async () => {
    const antes = await stock();
    const v = await vender(ana, orgA, { customer_id: cli, due_on: FUTURO }, [{ description: "Cemento", quantity: 4, unit_price: 10, product_id: prod }], []);
    await expect(como(db, ana, "select public.void_sale($1, $2, ' ')", [orgA, v])).rejects.toThrow("falta_motivo");
    await como(db, ana, "select public.void_sale($1, $2, 'Error de digitación')", [orgA, v]);
    expect(await stock()).toBe(antes);
    expect((await deuda(v)).state).toBe("canceled");
    await expect(como(db, ana, "select public.void_sale($1, $2, 'otra vez')", [orgA, v])).rejects.toThrow("estado_invalido");
    expect(await stock()).toBe(antes);
  });

  it("con abonos no se anula hasta anular los abonos", async () => {
    const v = await vender(ana, orgA, { customer_id: cli, due_on: FUTURO }, [{ description: "x", quantity: 1, unit_price: 100 }], [{ method: "cash", amount: 40 }]);
    const d = await deuda(v);
    expect(d.balance).toBe(60);
    await abonar(eva, orgA, d.id, 10);
    await expect(como(db, ana, "select public.void_sale($1, $2, 'motivo')", [orgA, v])).rejects.toThrow("venta_con_abonos");
    const p = (await como(db, ana, "select id from public.receivable_payments where receivable_id = $1", [d.id]))[0].id;
    await expect(como(db, eva, "select public.void_receivable_payment($1, $2, 'motivo')", [orgA, p])).rejects.toThrow("sin_permiso");
    await como(db, ana, "select public.void_receivable_payment($1, $2, 'Abono de otro')", [orgA, p]);
    await expect(como(db, ana, "select public.void_receivable_payment($1, $2, 'otra vez')", [orgA, p])).rejects.toThrow("estado_invalido");
    await como(db, ana, "select public.void_sale($1, $2, 'motivo')", [orgA, v]);
  });
});

describe("cobrar", () => {
  it("abona por partes, nunca de más, y un reintento no duplica", async () => {
    const v = await vender(ana, orgA, { customer_id: cli, due_on: FUTURO }, [{ description: "x", quantity: 1, unit_price: 100 }], []);
    const d = await deuda(v), clave = randomUUID();
    await abonar(eva, orgA, d.id, 30.5, clave);
    await abonar(eva, orgA, d.id, 30.5, clave);
    expect(await deuda(v)).toMatchObject({ balance: 69.5, paid: 30.5, state: "open" });
    await expect(abonar(eva, orgA, d.id, 69.51)).rejects.toThrow("abono_excede");
    await expect(abonar(eva, orgA, d.id, 0)).rejects.toThrow("cantidad_invalida");
    await expect(abonar(eva, orgA, d.id, -5)).rejects.toThrow("cantidad_invalida");
    await abonar(eva, orgA, d.id, 69.5);
    expect((await deuda(v)).state).toBe("paid");
    await expect(como(db, ana, "select public.cancel_receivable($1, $2, 'motivo')", [orgA, d.id])).rejects.toThrow("estado_invalido");
  });

  it("trae deudas antiguas, calcula el atraso, reprograma y resume por moneda", async () => {
    const u = await crearUsuario(db, "cobra@c.test"), org = await crearEmpresa(db, u, "Cobranzas C");
    const crear = (d: object) => como(db, u, "select public.create_receivable($1, gen_random_uuid(), $2::jsonb) id", [org, JSON.stringify({ customer: { name: "Bodega Sol" }, concept: "Cuaderno", currency: "PEN", ...d })]).then((r) => r[0].id as string);
    const hace = (n: number) => new Date(Date.now() - 5 * 3_600_000 - n * 86_400_000).toISOString().slice(0, 10);
    const vieja = await crear({ amount: 200, issued_on: hace(70), due_on: hace(40) });
    const c = (await db.query<{ customer_id: string }>("select customer_id from public.receivables where id = $1", [vieja])).rows[0].customer_id;
    await crear({ customer: undefined, customer_id: c, amount: 50, currency: "USD", issued_on: hace(0), due_on: hace(-3) });
    await expect(crear({ customer: undefined, customer_id: c, amount: 1, issued_on: hace(1), due_on: hace(2) })).rejects.toThrow("vencimiento_invalido");
    await expect(crear({ customer: undefined, amount: 1, due_on: FUTURO })).rejects.toThrow("cliente_invalido");
    const leer = async () => (await como(db, u, "select state, days_overdue::int d, contact_today h from public.receivable_list where id = $1", [vieja]))[0];
    expect(await leer()).toEqual({ state: "overdue", d: 40, h: null });
    const r = (await como(db, u, "select public.receivables_summary($1) r", [org]))[0].r;
    expect(r).toMatchObject({ total: 2, pending: 2, overdue: 1, amounts: [{ currency: "PEN", pending: 200, overdue: 200, d60: 200 }, { currency: "USD", pending: 50, week: 50, overdue: 0 }] });
    await como(db, u, "select public.add_collection_note($1, $2, 'Promete pagar', $3, $4)", [org, vieja, hace(0), hace(-10)]);
    expect(await leer()).toEqual({ state: "open", d: 0, h: true });
    expect((await como(db, u, "select old_due_on::text a, new_due_on::text b from public.receivable_notes"))[0]).toEqual({ a: hace(40), b: hace(-10) });
    await como(db, u, "select public.cancel_receivable($1, $2, 'Incobrable')", [org, vieja]);
    await expect(abonar(u, org, vieja, 1)).rejects.toThrow("estado_invalido");
  });
});

it("el reporte suma por día, producto, cliente, vendedor y método, sin contar lo anulado", async () => {
  const u = await crearUsuario(db, "rep@r.test"), org = await crearEmpresa(db, u, "Reporte R");
  const p = await crearProducto(db, u, org, { name: "Clavo", stock: 100, cost: 5 }), c = await cliente(u, org, "Uno");
  await vender(u, org, { customer_id: c }, [{ description: "Clavo", quantity: 2, unit_price: 11.8, product_id: p }], [{ method: "cash", amount: 20 }, { method: "card", amount: 3.6 }]);
  await vender(u, org, {}, [{ description: "Clavo", quantity: 1, unit_price: 11.8, product_id: p }], [{ method: "cash", amount: 11.8 }]);
  await vender(u, org, { currency: "USD" }, [{ description: "Flete", quantity: 1, unit_price: 7 }], [{ method: "cash", amount: 7 }]);
  const mala = await vender(u, org, {}, [{ description: "Clavo", quantity: 50, unit_price: 100, product_id: p }], [{ method: "cash", amount: 5000 }]);
  await como(db, u, "select public.void_sale($1, $2, 'error')", [org, mala]);
  const r = (await como(db, u, "select public.sales_report($1, '2000-01-01', '2099-01-01') r", [org]))[0].r as Record<string, object[]>;
  expect(r.totals).toMatchObject([{ currency: "PEN", sales: 2, total: 35.4 }, { currency: "USD", sales: 1, total: 7 }]);
  expect(r.products).toMatchObject([{ name: "Clavo", quantity: 3, total: 35.4 }, { name: "Flete" }]);
  expect(r.customers).toMatchObject([{ name: "Uno", total: 23.6 }, { name: "Sin cliente", currency: "PEN", total: 11.8 }, { currency: "USD" }]);
  expect(r.methods).toMatchObject([{ method: "cash", currency: "PEN", total: 31.8 }, { method: "cash", currency: "USD" }, { method: "card", total: 3.6 }]);
  expect(r.sellers[0]).toMatchObject({ name: "rep@r.test" });
  expect(r.margin).toEqual({ net: 30, cost: 15 });
});

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { totales, totalLinea } from "@/lib/cotizacion";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario, sumarMiembro } from "./ayuda";

let db: PGlite;
let ana: string, beto: string, orgA: string, orgB: string, cliA: string, cliB: string, qB: string;

const DATOS = { currency: "PEN", tax_name: "IGV", tax_rate: 18, tax_included: false, valid_until: "2099-12-31" };
const LINEA = { description: "Cemento", unit: "bolsa", quantity: 10, unit_price: 32.5, discount: 0 };
type Q = { id: string; code: string; state: string; number: number; version: number; subtotal: string; tax: string; total: string; customer_name: string };

async function guardar(u: string, org: string, datos: object, items: object[] = [LINEA], id: string | null = null) {
  const r = await como(db, u, "select public.save_quote($1, $2, $3::jsonb, $4::jsonb) id", [org, id, JSON.stringify({ ...DATOS, ...datos }), JSON.stringify(items)]);
  return r[0].id as string;
}
const estado = (u: string, org: string, id: string, s: string) =>
  como(db, u, "select public.set_quote_status($1, $2, $3::public.quote_status) c", [org, id, s]).then((r) => r[0].c as string);
const copiar = (u: string, org: string, id: string, version: boolean) =>
  como(db, u, "select public.copy_quote($1, $2, $3, '2099-12-31') id", [org, id, version]).then((r) => r[0].id as string);
const leer = (u: string, id: string) => como(db, u, "select * from public.quote_list where id = $1", [id]).then((r) => r[0] as unknown as Q);
const cliente = (u: string, org: string, nombre: string, ruc: string | null = null) =>
  como(db, u, "insert into public.customers (org_id, name, tax_id) values ($1, $2, $3) returning id", [org, nombre, ruc]).then((r) => r[0].id as string);

beforeAll(async () => {
  db = await crearBase();
  ana = await crearUsuario(db, "ana@a.test");
  beto = await crearUsuario(db, "beto@b.test");
  orgA = await crearEmpresa(db, ana, "Empresa A");
  orgB = await crearEmpresa(db, beto, "Empresa B");
  cliA = await cliente(ana, orgA, "Constructora A", "20100000001");
  cliB = await cliente(beto, orgB, "Cliente secreto", "20100000001");
  qB = await guardar(beto, orgB, { customer_id: cliB });
  await como(db, beto, "select public.save_quote_settings($1, $2::jsonb)", [orgB, JSON.stringify({ prefix: "b", start_number: 500, tax_name: "IGV", tax_rate: 18, tax_included: true, validity_days: 7 })]);
});

describe("aislamiento", () => {
  it.each(["customers", "quotes", "quote_items", "quote_settings", "quote_list"])("%s: Ana no ve filas de otra empresa", async (t) => {
    expect((await db.query(`select 1 from public.${t} where org_id = $1`, [orgB])).rows.length).toBeGreaterThan(0);
    expect(await como(db, ana, `select 1 from public.${t} where org_id = $1`, [orgB])).toEqual([]);
  });

  it("no puede escribir en otra empresa ni usar sus registros desde la propia", async () => {
    await expect(guardar(ana, orgB, { customer_id: cliB })).rejects.toThrow("sin_permiso");
    await expect(guardar(ana, orgA, { customer_id: cliB })).rejects.toThrow("cliente_invalido");
    await expect(guardar(ana, orgA, { customer_id: cliA }, [LINEA], qB)).rejects.toThrow("no_encontrado");
    const prodB = await crearProducto(db, beto, orgB, { name: "Producto B" });
    await expect(guardar(ana, orgA, { customer_id: cliA }, [{ ...LINEA, product_id: prodB }])).rejects.toThrow(/foreign key/);
    for (const org of [orgA, orgB]) {
      const e = org === orgA ? "no_encontrado" : "sin_permiso";
      await expect(estado(ana, org, qB, "sent")).rejects.toThrow(e);
      await expect(copiar(ana, org, qB, false)).rejects.toThrow(e);
    }
    await expect(cliente(ana, orgB, "Intruso")).rejects.toThrow(/row-level security/);
    expect(await como(db, ana, "delete from public.quotes where id = $1 returning id", [qB])).toEqual([]);
    expect(await como(db, ana, "update public.quotes set next_action = 'x' where id = $1 returning id", [qB])).toEqual([]);
    expect(await como(db, ana, "update public.customers set name = 'xx' where id = $1 returning id", [cliB])).toEqual([]);
    await expect(como(db, ana, "select public.save_quote_settings($1, '{}')", [orgB])).rejects.toThrow("sin_permiso");
    await expect(como(db, ana, "select public.set_quote_logo($1, null)", [orgB])).rejects.toThrow("sin_permiso");
    expect((await como(db, ana, "select public.quotes_summary($1) s", [orgB]))[0].s).toMatchObject({ total: 0, amounts: [] });
  });

  it("los importes, el estado y las líneas no se escriben a mano", async () => {
    for (const c of ["total = 1", "status = 'accepted'", "number = 9", "customer_data = '{}'"])
      await expect(como(db, ana, `update public.quotes set ${c}`)).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "update public.quote_items set unit_price = 1")).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "delete from public.quote_items")).rejects.toThrow(/permission denied/);
    await expect(como(db, ana, "update public.quote_settings set logo = 'x'")).rejects.toThrow(/permission denied/);
  });

  it("respeta los roles", async () => {
    const [lector, empleado] = await Promise.all(["lector", "empleado"].map((n) => crearUsuario(db, `${n}@a.test`)));
    await sumarMiembro(db, orgA, lector, "viewer");
    await sumarMiembro(db, orgA, empleado, "employee");
    const q = await guardar(empleado, orgA, { customer_id: cliA });
    expect(await leer(lector, q)).toBeTruthy();
    await expect(guardar(lector, orgA, { customer_id: cliA })).rejects.toThrow("sin_permiso");
    await expect(estado(lector, orgA, q, "sent")).rejects.toThrow("sin_permiso");
    await expect(cliente(lector, orgA, "Nuevo")).rejects.toThrow(/row-level security/);
    expect(await como(db, lector, "delete from public.quotes where id = $1 returning id", [q])).toEqual([]);
    await expect(como(db, empleado, "select public.save_quote_settings($1, '{}')", [orgA])).rejects.toThrow("sin_permiso");
    await expect(como(db, empleado, "select public.set_quote_logo($1, null)", [orgA])).rejects.toThrow("sin_permiso");
    expect((await como(db, empleado, "delete from public.quotes where id = $1 returning id", [q])).length).toBe(1);
  });
});

describe("numeración y estados", () => {
  it("numera al emitir, sin saltos aunque se borren borradores, y aparte por empresa", async () => {
    const [a, b, c] = [await guardar(ana, orgA, { customer_id: cliA }), await guardar(ana, orgA, { customer_id: cliA }), await guardar(ana, orgA, { customer_id: cliA })];
    expect((await leer(ana, a)).code).toBeNull();
    expect(await estado(ana, orgA, a, "sent")).toBe("COT-000001");
    await como(db, ana, "delete from public.quotes where id = $1", [b]);
    expect(await estado(ana, orgA, c, "sent")).toBe("COT-000002");
    expect(await estado(beto, orgB, await guardar(beto, orgB, { customer_id: cliB }), "sent")).toBe("B-000500");
    expect(await estado(beto, orgB, await guardar(beto, orgB, { customer_id: cliB }), "sent")).toBe("B-000501");
  });

  it("una emitida no se edita ni se borra, y conserva sus datos aunque cambien cliente, producto y empresa", async () => {
    const cli = await cliente(ana, orgA, "Nombre original");
    const prod = await crearProducto(db, ana, orgA, { name: "Tubo", price: 15 });
    const q = await guardar(ana, orgA, { customer_id: cli }, [{ ...LINEA, product_id: prod, description: "Tubo", unit_price: 15 }]);
    await estado(ana, orgA, q, "sent");
    await expect(guardar(ana, orgA, { customer_id: cli }, [LINEA], q)).rejects.toThrow("cotizacion_emitida");
    expect(await como(db, ana, "delete from public.quotes where id = $1 returning id", [q])).toEqual([]);
    await como(db, ana, "update public.customers set name = 'Otro nombre' where id = $1", [cli]);
    await como(db, ana, "update public.products set name = 'Otro', price = 99 where id = $1", [prod]);
    await como(db, ana, "update public.organizations set phone = '999' where id = $1", [orgA]);
    expect(await leer(ana, q)).toMatchObject({ customer_name: "Nombre original", total: "177.00", issuer_data: { name: "Empresa A", phone: null } });
    expect((await como(db, ana, "select description, unit_price::float p from public.quote_items where quote_id = $1", [q]))[0]).toEqual({ description: "Tubo", p: 15 });
  });

  it("la nueva versión conserva el número y reemplaza a la anterior solo al emitirse", async () => {
    const v1 = await guardar(ana, orgA, { customer_id: cliA });
    const codigo = await estado(ana, orgA, v1, "sent");
    const v2 = await copiar(ana, orgA, v1, true);
    expect(await copiar(ana, orgA, v1, true)).toBe(v2); // no se abren dos correcciones
    expect((await leer(ana, v1)).state).toBe("sent");
    expect(await estado(ana, orgA, v2, "sent")).toBe(`${codigo}-V2`);
    expect((await leer(ana, v1)).state).toBe("replaced");
    await expect(estado(ana, orgA, v1, "accepted")).rejects.toThrow("estado_invalido");
    await expect(copiar(ana, orgA, v1, true)).rejects.toThrow("estado_invalido");
    // Si el cliente aceptó la vigente, una corrección pendiente ya no puede pisarla.
    const v3 = await copiar(ana, orgA, v2, true);
    await estado(ana, orgA, v2, "accepted");
    await expect(estado(ana, orgA, v3, "sent")).rejects.toThrow("version_aceptada");
  });

  it("solo admite cambios de estado con sentido", async () => {
    const q = await guardar(ana, orgA, { customer_id: cliA });
    for (const s of ["accepted", "rejected", "draft", "replaced"]) await expect(estado(ana, orgA, q, s)).rejects.toThrow("estado_invalido");
    await estado(ana, orgA, q, "sent");
    for (const s of ["draft", "replaced", "sent"]) await expect(estado(ana, orgA, q, s)).rejects.toThrow("estado_invalido");
    await estado(ana, orgA, q, "accepted");
    await expect(copiar(ana, orgA, q, true)).rejects.toThrow("estado_invalido");
    await estado(ana, orgA, q, "sent");
    await estado(ana, orgA, q, "rejected");
  });

  it("vence al pasar su fecha y no se emite con una fecha pasada", async () => {
    const vieja = await guardar(ana, orgA, { customer_id: cliA, valid_until: "2020-01-01" });
    await expect(estado(ana, orgA, vieja, "sent")).rejects.toThrow("vigencia_pasada");
    const q = await guardar(ana, orgA, { customer_id: cliA });
    await estado(ana, orgA, q, "sent");
    await db.query("update public.quotes set valid_until = private.today_in('PE') where id = $1", [q]);
    expect(await leer(ana, q)).toMatchObject({ state: "sent", expiring: true });
    await db.query("update public.quotes set valid_until = private.today_in('PE') - 1 where id = $1", [q]);
    expect(await leer(ana, q)).toMatchObject({ state: "expired", expiring: false });
  });
});

describe("importes", () => {
  it("la vista previa coincide con la base en casos difíciles y al azar", async () => {
    let semilla = 7;
    const azar = (max: number, dec: number) => { semilla = (semilla * 48271) % 2147483647; return Math.round((semilla / 2147483647) * max * 10 ** dec) / 10 ** dec; };
    const casos = [
      { items: [{ quantity: 1, unit_price: 1.005, discount: 0 }], tasa: 18, incluido: false },
      { items: [{ quantity: 3, unit_price: 33.335, discount: 12.5 }, { quantity: 0.333, unit_price: 0.015, discount: 0 }], tasa: 18, incluido: true },
      { items: [{ quantity: 5, unit_price: 10, discount: 100 }], tasa: 0, incluido: false },
      ...Array.from({ length: 40 }, (_, i) => ({
        items: Array.from({ length: 1 + (i % 6) }, () => ({ quantity: azar(500, 3) + 0.001, unit_price: azar(2000, 4), discount: azar(100, 2) })),
        tasa: [18, 16, 19, 10.5, 0][i % 5], incluido: i % 2 === 0,
      })),
    ];
    for (const c of casos) {
      const items = c.items.map((x) => ({ ...LINEA, ...x, quantity: Number(x.quantity.toFixed(3)) }));
      const q = await guardar(ana, orgA, { customer_id: cliA, tax_rate: c.tasa, tax_included: c.incluido }, items);
      const lineas = items.map((x) => ({ cantidad: x.quantity, precio: x.unit_price, descuento: x.discount }));
      const [r] = await como(db, ana, "select subtotal::float subtotal, tax::float impuesto, total::float total from public.quotes where id = $1", [q]);
      expect(r, JSON.stringify(c)).toEqual(totales(lineas, c.tasa, c.incluido, "PEN"));
      const filas = await como(db, ana, "select total::float t from public.quote_items where quote_id = $1 order by position", [q]);
      expect(filas.map((f) => f.t)).toEqual(lineas.map((l) => totalLinea(l, "PEN")));
    }
  });

  it("con impuesto incluido el total es el que se escribió; por agregar, se suma", async () => {
    const de = async (tax_included: boolean) => leer(ana, await guardar(ana, orgA, { customer_id: cliA, tax_included }, [{ ...LINEA, quantity: 1, unit_price: 118 }]));
    expect(await de(true)).toMatchObject({ subtotal: "100.00", tax: "18.00", total: "118.00" });
    expect(await de(false)).toMatchObject({ subtotal: "118.00", tax: "21.24", total: "139.24" });
  });

  it("rechaza líneas inválidas sin dejar nada a medias", async () => {
    const antes = (await db.query("select 1 from public.quotes")).rows.length;
    await expect(guardar(ana, orgA, { customer_id: cliA }, [])).rejects.toThrow("sin_lineas");
    for (const mala of [{ quantity: 0 }, { quantity: -1 }, { unit_price: -1 }, { discount: 101 }, { description: " " }])
      await expect(guardar(ana, orgA, { customer: { name: "No debe quedar" } }, [LINEA, { ...LINEA, ...mala }])).rejects.toThrow(/check constraint/);
    await expect(guardar(ana, orgA, { customer_id: cliA }, [{ ...LINEA, quantity: 9999999999, unit_price: 9999999999 }])).rejects.toThrow("importe_excesivo");
    await expect(guardar(ana, orgA, { customer_id: cliA, currency: "MXN" })).rejects.toThrow("moneda_invalida");
    expect((await db.query("select 1 from public.quotes")).rows.length).toBe(antes);
    expect((await db.query("select 1 from public.customers where name = 'No debe quedar'")).rows).toEqual([]);
  });
});

describe("clientes y plan", () => {
  it("crea al cliente junto con la cotización y evita repetir el RUC", async () => {
    const q = await guardar(ana, orgA, { customer: { name: "Cliente nuevo", tax_id: "20999999999" } });
    expect((await leer(ana, q)).customer_name).toBe("Cliente nuevo");
    await expect(guardar(ana, orgA, { customer: { name: "Repetido", tax_id: "20999999999" } })).rejects.toThrow("cliente_repetido");
  });

  it("duplicar crea un borrador nuevo, sin número y con las mismas líneas", async () => {
    const q = await guardar(ana, orgA, { customer_id: cliA }, [LINEA, { ...LINEA, description: "Arena" }]);
    await estado(ana, orgA, q, "sent");
    const n = await copiar(ana, orgA, q, false);
    expect(await leer(ana, n)).toMatchObject({ state: "draft", number: null, version: 1, total: (await leer(ana, q)).total });
    expect((await como(db, ana, "select description from public.quote_items where quote_id = $1 order by position", [n])).map((x) => x.description)).toEqual(["Cemento", "Arena"]);
  });

  it("funciona sin Inventario contratado, y sin plan se cierra", async () => {
    const u = await crearUsuario(db, "solo@c.test");
    const o = await crearEmpresa(db, u, "Solo cotiza");
    await db.query("update public.subscriptions set plan_id = 'cotizaciones', status = 'active' where org_id = $1", [o]);
    expect((await como(db, u, "select public.org_access($1) a", [o]))[0].a).toMatchObject({ apps: ["cotizaciones"] });
    const q = await guardar(u, o, { customer: { name: "Cliente" } });
    await estado(u, o, q, "sent");
    await db.query("update public.subscriptions set plan_id = 'inventario' where org_id = $1", [o]);
    expect(await leer(u, q)).toBeUndefined();
    await expect(guardar(u, o, { customer: { name: "Otro" } })).rejects.toThrow("app_no_contratada");
    await expect(estado(u, o, q, "accepted")).rejects.toThrow("app_no_contratada");
    expect(await como(db, u, "update public.quotes set next_action = 'x' returning id")).toEqual([]);
  });

  it("el resumen no suma monedas distintas", async () => {
    const u = await crearUsuario(db, "monedas@c.test");
    const o = await crearEmpresa(db, u, "Monedas");
    for (const currency of ["PEN", "PEN", "USD"]) await estado(u, o, await guardar(u, o, { currency, tax_rate: 0, customer: { name: "Cliente" } }), "sent");
    expect((await como(db, u, "select public.quotes_summary($1) s", [o]))[0].s).toEqual({
      total: 3, open: 3, expiring: 0, expired: 0, follow_up: 0, amounts: [{ currency: "PEN", total: 650 }, { currency: "USD", total: 325 }],
    });
  });
});

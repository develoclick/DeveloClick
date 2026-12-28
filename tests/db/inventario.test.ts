import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { como, crearBase, crearEmpresa, crearProducto, crearUsuario } from "./ayuda";

let db: PGlite;
let u: string, org: string;
const mover = (p: string, tipo: string, cant: number, costo: number | null = null) =>
  como(db, u, "select public.record_movement($1, $2, $3::public.movement_type, $4, $5) s", [org, p, tipo, cant, costo]).then((r) => Number(r[0].s));

beforeAll(async () => {
  db = await crearBase();
  u = await crearUsuario(db, "u@a.test");
  org = await crearEmpresa(db, u, "Distribuidora");
});

describe("movimientos", () => {
  it("entradas, salidas y ajustes dejan un kardex que cuadra", async () => {
    const p = await crearProducto(db, u, org, { name: "Cemento", stock: 10, cost: 20 });
    expect(await mover(p, "in", 5, 22)).toBe(15);
    expect(await mover(p, "out", 4)).toBe(11);
    expect(await mover(p, "adjust", 9)).toBe(9); // se contaron 9
    const m = await como(db, u, "select type, quantity::float q, stock_after::float s from public.stock_movements where product_id = $1 order by id", [p]);
    expect(m).toEqual([
      { type: "initial", q: 10, s: 10 }, { type: "in", q: 5, s: 15 },
      { type: "out", q: -4, s: 11 }, { type: "adjust", q: -2, s: 9 },
    ]);
    const [r] = await como(db, u, "select stock::float s, cost::float c from public.product_list where id = $1", [p]);
    expect(r).toEqual({ s: m.reduce((a, x) => a + (x.q as number), 0), c: 22 });
  });

  it("no permite vender más de lo que hay, y el intento no deja rastro", async () => {
    const p = await crearProducto(db, u, org, { name: "Arena", stock: 2 });
    await expect(mover(p, "out", 3)).rejects.toThrow("stock_insuficiente");
    expect((await como(db, u, "select 1 from public.stock_movements where product_id = $1", [p])).length).toBe(1);
  });

  it("rechaza cantidades inválidas y ajustes sin cambio", async () => {
    const p = await crearProducto(db, u, org, { name: "Yeso", stock: 2 });
    for (const c of [0, -1]) await expect(mover(p, "in", c)).rejects.toThrow("cantidad_invalida");
    await expect(mover(p, "adjust", 2)).rejects.toThrow("sin_cambios");
    await expect(mover(p, "initial", 2)).rejects.toThrow("cantidad_invalida");
  });

  it("acepta decimales sin error de redondeo", async () => {
    const p = await crearProducto(db, u, org, { name: "Cable", unit: "metro", stock: 0.1 });
    expect(await mover(p, "in", 0.2)).toBe(0.3);
  });

  it("marca el producto por reponer al llegar al mínimo", async () => {
    const p = await crearProducto(db, u, org, { name: "Pintura", stock: 6, min_stock: 5 });
    const falta = async () => (await como(db, u, "select needs_restock n from public.products where id = $1", [p]))[0].n;
    expect(await falta()).toBe(false);
    await mover(p, "out", 1);
    expect(await falta()).toBe(true);
  });
});

describe("altas", () => {
  it("importa en bloque reutilizando categorías sin distinguir mayúsculas", async () => {
    const items = [{ name: "A", category: "Tubos" }, { name: "B", category: "tubos " }, { name: "C" }];
    await como(db, u, "select public.create_products($1, $2::jsonb)", [org, JSON.stringify(items)]);
    expect((await como(db, u, "select 1 from public.categories where lower(name) = 'tubos'")).length).toBe(1);
  });

  it("si una fila falla no entra ninguna", async () => {
    const items = [{ name: "Fila buena", sku: "R1" }, { name: "Repetida", sku: "r1" }];
    await expect(como(db, u, "select public.create_products($1, $2::jsonb)", [org, JSON.stringify(items)])).rejects.toThrow("codigo_repetido");
    expect(await como(db, u, "select 1 from public.products where name = 'Fila buena'")).toEqual([]);
  });

  it("aplica el límite de productos del plan, también al reactivar", async () => {
    await db.query("update public.plans set max_products = (select count(*) from public.products where org_id = $1) where id = 'business'", [org]);
    await expect(crearProducto(db, u, org, { name: "Extra" })).rejects.toThrow("limite_productos");
    const [{ id }] = await como(db, u, "update public.products set archived_at = now() where name = 'Yeso' returning id");
    await crearProducto(db, u, org, { name: "Ocupa el lugar" });
    await expect(como(db, u, "update public.products set archived_at = null where id = $1", [id])).rejects.toThrow("limite_productos");
    await expect(mover(id as string, "in", 1)).rejects.toThrow("no_encontrado"); // archivado no se mueve
  });
});

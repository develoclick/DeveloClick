import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { admiteAproximada, filtrosDeBusqueda } from "@/lib/busqueda";
import type { Tarifa } from "@/lib/precios";

export type ProductoFila = {
  id: string; name: string; sku: string | null; barcode: string | null; category_id: string | null; unit: string;
  /** Nulo si esta persona no puede ver costos. */
  cost: number | null; price: number; min_stock: number; stock: number; needs_restock: boolean; archived_at: string | null;
  wholesale_price: number | null; wholesale_from: number | null; units: { name: string; factor: number; price: number }[];
};
export type Movimiento = {
  id: number; product_id: string; product_name: string; product_sku: string | null; product_unit: string;
  type: "initial" | "in" | "out" | "adjust"; quantity: number; stock_after: number; unit_cost: number | null;
  note: string | null; created_by_email: string | null; created_at: string;
};
export type Categoria = { id: string; name: string };
export type Filtros = { q?: string; categoria?: string; ver?: string };

export const TIPOS_MOVIMIENTO: Record<Movimiento["type"], string> = { initial: "Stock inicial", in: "Entrada", out: "Salida", adjust: "Ajuste" };
export const POR_PAGINA = 50;
const COLUMNAS = "id, name, sku, barcode, category_id, unit, cost, price, min_stock, stock, needs_restock, archived_at, wholesale_price, wholesale_from, units";
/** Columnas con las que se arma una tarifa. */
export const COLUMNAS_TARIFA = "unit, price, wholesale_price, wholesale_from, units";
export const tarifaDe = (p: Pick<ProductoFila, "unit" | "price" | "wholesale_price" | "wholesale_from" | "units">): Tarifa =>
  ({ base: p.unit, precio: p.price, mayor: p.wholesale_price, desde: p.wholesale_from, presentaciones: p.units.map((u) => ({ nombre: u.name, factor: u.factor, precio: u.price })) });
const COLUMNAS_MOV = "id, product_id, product_name, product_sku, product_unit, type, quantity, stock_after, unit_cost, note, created_by_email, created_at";

function consulta(db: SupabaseClient, org: string, f: Filtros, aproximada = false) {
  let c = db.from("product_list").select(COLUMNAS, { count: "exact" }).eq("org_id", org);
  c = f.ver === "archivados" ? c.not("archived_at", "is", null) : c.is("archived_at", null);
  if (f.ver === "reponer") c = c.eq("needs_restock", true);
  if (f.categoria && /^[0-9a-f-]{36}$/.test(f.categoria)) c = c.eq("category_id", f.categoria);
  for (const x of filtrosDeBusqueda(f.q ?? "", ["name", "sku"], { exactas: ["barcode"], aproximada })) c = c.or(x);
  return c.order("name").order("id");
}

/** `parecidos`: nada coincidía tal cual y se buscó tolerando un error de escritura. */
export async function listarProductos(db: SupabaseClient, org: string, f: Filtros, pagina: number) {
  const desde = (pagina - 1) * POR_PAGINA;
  const pedir = async (aproximada: boolean) => {
    const { data, count, error } = await consulta(db, org, f, aproximada).range(desde, desde + POR_PAGINA - 1);
    // Página fuera de rango: PostgREST responde 416, no es una avería.
    if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer los productos");
    return { productos: (data ?? []) as ProductoFila[], total: count ?? 0, parecidos: aproximada, fuera: Boolean(error) };
  };
  const r = await pedir(false);
  return r.productos.length || r.fuera || !admiteAproximada(f.q ?? "") ? r : pedir(true);
}

/** Recorre todas las páginas: la API devuelve como máximo 1000 filas por vez. */
async function recorrer<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: unknown }>, max: number) {
  const todo: T[] = [];
  for (let d = 0; d < max; d += 1000) {
    const { data, error } = await pedir(d, d + 999);
    if (error) throw new Error("No se pudo exportar");
    todo.push(...(data as T[]));
    if ((data as T[]).length < 1000) break;
  }
  return todo;
}
export async function todosLosProductos(db: SupabaseClient, org: string, f: Filtros) {
  const pedir = (aproximada: boolean) => recorrer<ProductoFila>((a, b) => consulta(db, org, f, aproximada).range(a, b), 50_000);
  const r = await pedir(false);
  return r.length || !admiteAproximada(f.q ?? "") ? r : pedir(true);
}

export const MAX_MOVIMIENTOS_EXPORTADOS = 20_000;
export const todosLosMovimientos = (db: SupabaseClient, org: string) =>
  recorrer<Movimiento>((a, b) => db.from("movement_log").select(COLUMNAS_MOV).eq("org_id", org).order("id", { ascending: false }).range(a, b), MAX_MOVIMIENTOS_EXPORTADOS);

export async function listarMovimientos(db: SupabaseClient, org: string, pagina: number, producto?: string, porPagina = POR_PAGINA) {
  const desde = (pagina - 1) * porPagina;
  let c = db.from("movement_log").select(COLUMNAS_MOV).eq("org_id", org);
  if (producto) c = c.eq("product_id", producto);
  // Se pide una fila de más para saber si hay otra página sin contar toda la tabla.
  const { data, error } = await c.order("id", { ascending: false }).range(desde, desde + porPagina);
  if (error) throw new Error("No se pudieron leer los movimientos");
  return { movimientos: (data as Movimiento[]).slice(0, porPagina), hayMas: data.length > porPagina };
}

export async function listarCategorias(db: SupabaseClient, org: string) {
  const { data, error } = await db.from("categories").select("id, name").eq("org_id", org).order("name");
  if (error) throw new Error("No se pudieron leer las categorías");
  return data as Categoria[];
}

export async function leerProducto(db: SupabaseClient, org: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await db.from("product_list").select(COLUMNAS).eq("org_id", org).eq("id", id).maybeSingle();
  return data as ProductoFila | null;
}

export async function resumen(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("inventory_summary", { p_org: org });
  if (error) throw new Error("No se pudo leer el resumen");
  return (data as { products: number; restock: number; stock_cost: number | null; stock_price: number }[])[0];
}

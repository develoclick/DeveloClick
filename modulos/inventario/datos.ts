import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ProductoFila = {
  id: string; name: string; sku: string | null; barcode: string | null; category_id: string | null; unit: string;
  cost: number; price: number; min_stock: number; stock: number; needs_restock: boolean; archived_at: string | null;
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
const COLUMNAS = "id, name, sku, barcode, category_id, unit, cost, price, min_stock, stock, needs_restock, archived_at";
const COLUMNAS_MOV = "id, product_id, product_name, product_sku, product_unit, type, quantity, stock_after, unit_cost, note, created_by_email, created_at";

/** Quita lo que tiene significado en los filtros de PostgREST o en LIKE. */
export const limpiarBusqueda = (q: string) => q.replace(/[%_\\"(),*:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

function consulta(db: SupabaseClient, org: string, f: Filtros) {
  let c = db.from("products").select(COLUMNAS, { count: "exact" }).eq("org_id", org);
  c = f.ver === "archivados" ? c.not("archived_at", "is", null) : c.is("archived_at", null);
  if (f.ver === "reponer") c = c.eq("needs_restock", true);
  if (f.categoria && /^[0-9a-f-]{36}$/.test(f.categoria)) c = c.eq("category_id", f.categoria);
  const q = limpiarBusqueda(f.q ?? "");
  if (q) c = c.or(`name.ilike."%${q}%",sku.ilike."%${q}%",barcode.eq."${q}"`);
  return c.order("name").order("id");
}

export async function listarProductos(db: SupabaseClient, org: string, f: Filtros, pagina: number) {
  const desde = (pagina - 1) * POR_PAGINA;
  const { data, count, error } = await consulta(db, org, f).range(desde, desde + POR_PAGINA - 1);
  // Página fuera de rango: PostgREST responde 416, no es una avería.
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer los productos");
  return { productos: (data ?? []) as ProductoFila[], total: count ?? 0 };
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
export const todosLosProductos = (db: SupabaseClient, org: string, f: Filtros) =>
  recorrer<ProductoFila>((a, b) => consulta(db, org, f).range(a, b), 50_000);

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
  const { data } = await db.from("products").select(COLUMNAS).eq("org_id", org).eq("id", id).maybeSingle();
  return data as ProductoFila | null;
}

export async function resumen(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("inventory_summary", { p_org: org });
  if (error) throw new Error("No se pudo leer el resumen");
  return (data as { products: number; restock: number; stock_cost: number; stock_price: number }[])[0];
}

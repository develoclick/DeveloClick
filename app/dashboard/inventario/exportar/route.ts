import type { NextRequest } from "next/server";
import { descargar } from "@/lib/descarga";
import { exigirApp } from "@/lib/sesion";
import { listarCategorias, TIPOS_MOVIMIENTO, todosLosMovimientos, todosLosProductos } from "@/modulos/inventario/datos";
import type { Celda } from "@/modulos/inventario/exportar";

export async function GET(request: NextRequest) {
  const { supabase, empresa } = await exigirApp("inventario");
  const q = request.nextUrl.searchParams;
  const movimientos = q.get("que") === "movimientos";
  let titulos: string[], filas: Celda[][];

  if (movimientos) {
    titulos = ["Fecha (UTC)", "Producto", "SKU", "Movimiento", "Cantidad", "Saldo", "Costo unitario", "Responsable", "Nota"];
    filas = (await todosLosMovimientos(supabase, empresa.id)).map((m) => [m.created_at.slice(0, 19).replace("T", " "), m.product_name, m.product_sku, TIPOS_MOVIMIENTO[m.type], m.quantity, m.stock_after, m.unit_cost, m.created_by_email, m.note]);
  } else {
    // Mismos títulos que reconoce la importación: lo exportado se puede volver a pegar.
    titulos = ["Nombre", "SKU", "Código de barras", "Categoría", "Unidad", "Costo", "Precio", "Stock", "Mínimo"];
    const categorias = new Map((await listarCategorias(supabase, empresa.id)).map((c) => [c.id, c.name]));
    filas = (await todosLosProductos(supabase, empresa.id, Object.fromEntries(q))).map((p) => [p.name, p.sku, p.barcode, p.category_id ? (categorias.get(p.category_id) ?? null) : null, p.unit, p.cost, p.price, p.stock, p.min_stock]);
  }

  return descargar(movimientos ? "movimientos" : "productos", titulos, filas, q.get("formato"));
}

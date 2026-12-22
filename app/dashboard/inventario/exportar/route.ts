import type { NextRequest } from "next/server";
import writeXlsxFile from "write-excel-file/node";
import { exigirApp } from "@/lib/sesion";
import { listarCategorias, TIPOS_MOVIMIENTO, todosLosMovimientos, todosLosProductos } from "@/modulos/inventario/datos";
import { aCsv, type Celda } from "@/modulos/inventario/exportar";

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

  const nombre = `${movimientos ? "movimientos" : "productos"}-${new Date().toISOString().slice(0, 10)}`;
  const cabeceras = (tipo: string, ext: string) => ({ "Content-Type": tipo, "Content-Disposition": `attachment; filename="${nombre}.${ext}"`, "Cache-Control": "private, no-store" });
  if (q.get("formato") === "csv") return new Response(aCsv(titulos, filas), { headers: cabeceras("text/csv; charset=utf-8", "csv") });

  const hoja = [
    titulos.map((value) => ({ value, fontWeight: "bold" as const })),
    ...filas.map((f) => f.map((c) => (c === null ? null : typeof c === "number" ? { value: c, type: Number } : { value: c, type: String }))),
  ];
  const buffer = await writeXlsxFile(hoja).toBuffer();
  return new Response(new Uint8Array(buffer), { headers: cabeceras("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx") });
}

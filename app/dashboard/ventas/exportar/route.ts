import type { NextRequest } from "next/server";
import { descargar } from "@/lib/descarga";
import { exigirApp } from "@/lib/sesion";
import { documentosDeVentas } from "@/modulos/facturacion/datos";
import { resumenComprobante } from "@/modulos/facturacion/resumen";
import { COBROS } from "@/modulos/ventas/cobro";
import { todasLasVentas } from "@/modulos/ventas/datos";

export async function GET(request: NextRequest) {
  const { supabase, empresa } = await exigirApp("ventas");
  const q = request.nextUrl.searchParams, v = (k: string) => q.get(k) ?? "";
  const filas = await todasLasVentas(supabase, empresa.id, { q: v("q"), ver: v("ver"), desde: v("desde"), hasta: v("hasta") });
  const documentos = await documentosDeVentas(supabase, empresa.id, filas.map((x) => x.id));
  return descargar("ventas", ["Número", "Fecha", "Cliente", "Estado", "Moneda", "Subtotal", "Impuesto", "Total", "Pagado al vender", "No cobrado al vender", "Vendió", "Comprobante de otro sistema", "Devuelto", "Cobro", "Comprobante", "Detalle del comprobante"],
    filas.map((x) => { const c = resumenComprobante(x, documentos.get(x.id)); return [x.code, x.sold_on, x.customer_name, x.status === "voided" ? "Anulada" : "Registrada", x.currency, x.subtotal, x.tax, x.total, x.paid, x.credit, x.created_by_email, x.external_document, x.returned_total, COBROS[x.collection].texto, c.texto, c.detalle ?? null]; }), q.get("formato"));
}

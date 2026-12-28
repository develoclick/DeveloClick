import type { NextRequest } from "next/server";
import { descargar } from "@/lib/descarga";
import { exigirCompras, todasLasCompras } from "@/modulos/compras/datos";

export async function GET(request: NextRequest) {
  const { supabase, empresa } = await exigirCompras();
  const q = request.nextUrl.searchParams, v = (k: string) => q.get(k) ?? "";
  const filas = await todasLasCompras(supabase, empresa.id, { q: v("q"), ver: v("ver"), desde: v("desde"), hasta: v("hasta") });
  return descargar("compras", ["Número", "Fecha", "Proveedor", "Factura o guía", "Estado", "Moneda", "Subtotal", "Impuesto", "Total", "Pagado", "Por pagar", "Vence", "Registró"],
    filas.map((x) => [x.code, x.bought_on, x.supplier_name, x.document, x.status === "voided" ? "Anulada" : "Registrada", x.currency, x.subtotal, x.tax, x.total, x.paid, x.pending ? x.balance : 0, x.due_on, x.created_by_email]), q.get("formato"));
}

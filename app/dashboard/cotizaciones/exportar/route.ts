import type { NextRequest } from "next/server";
import { descargar } from "@/lib/descarga";
import { exigirApp } from "@/lib/sesion";
import { todasLasCotizaciones } from "@/modulos/cotizaciones/datos";
import { ESTADOS } from "@/modulos/cotizaciones/estados";

export async function GET(request: NextRequest) {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const q = request.nextUrl.searchParams;
  const ver = q.get("ver") ?? "";
  const filas = await todasLasCotizaciones(supabase, empresa.id, { q: q.get("q") ?? "", ver: ver === "seguimiento" || ver in ESTADOS ? ver : "" });
  return descargar("cotizaciones", ["Número", "Cliente", "Asunto", "Estado", "Moneda", "Total", "Emitida (UTC)", "Válida hasta", "Próxima acción", "Fecha de la acción", "Creada por"],
    filas.map((c) => [c.code, c.customer_name, c.subject, ESTADOS[c.state].texto, c.currency, c.total, c.sent_at?.slice(0, 19).replace("T", " ") ?? null, c.valid_until, c.next_action, c.next_action_on, c.created_by_email]),
    q.get("formato"));
}

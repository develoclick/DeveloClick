import type { NextRequest } from "next/server";
import { descargar } from "@/lib/descarga";
import { exigirApp } from "@/lib/sesion";
import { todasLasDeudas } from "@/modulos/cobranzas/datos";
import { ESTADOS } from "@/modulos/cobranzas/estados";

export async function GET(request: NextRequest) {
  const { supabase, empresa } = await exigirApp("cuentas-por-cobrar");
  const q = request.nextUrl.searchParams;
  const filas = await todasLasDeudas(supabase, empresa.id, { q: q.get("q") ?? "", ver: q.get("ver") ?? "" });
  return descargar("cuentas-por-cobrar", ["Cliente", "Teléfono", "Concepto", "Estado", "Días de atraso", "Moneda", "Deuda inicial", "Abonado", "Falta pagar", "Fecha", "Vence", "Volver a llamar"],
    filas.map((d) => [d.customer_name, d.customer_phone, d.concept, ESTADOS[d.state].texto, d.days_overdue, d.currency, d.amount, d.paid, d.balance, d.issued_on, d.due_on, d.next_contact_on]), q.get("formato"));
}
